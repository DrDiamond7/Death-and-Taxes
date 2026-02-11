import * as client from "openid-client";
import { Strategy, type VerifyFunction } from "openid-client/passport";

import passport from "passport";
import session from "express-session";
import type { Express, RequestHandler } from "express";
import memoize from "memoizee";
import connectPg from "connect-pg-simple";
import { authStorage } from "./storage";

const getOidcConfig = memoize(
  async () => {
    if (!process.env.REPL_ID) {
      throw new Error(
        "Missing required environment variable: REPL_ID. " +
        "This is required for Replit OAuth authentication."
      );
    }
    return await client.discovery(
      new URL(process.env.ISSUER_URL ?? "https://replit.com/oidc"),
      process.env.REPL_ID
    );
  },
  { maxAge: 3600 * 1000 }
);

export function getSession() {
  if (!process.env.SESSION_SECRET) {
    throw new Error(
      "Missing required environment variable: SESSION_SECRET. " +
      "This is required for secure session management."
    );
  }
  if (!process.env.DATABASE_URL) {
    throw new Error(
      "Missing required environment variable: DATABASE_URL. " +
      "This is required for session storage."
    );
  }
  const sessionTtl = 7 * 24 * 60 * 60 * 1000; // 1 week
  const pgStore = connectPg(session);
  const sessionStore = new pgStore({
    conString: process.env.DATABASE_URL,
    createTableIfMissing: true,
    ttl: sessionTtl,
    tableName: "sessions",
  });
  return session({
    secret: process.env.SESSION_SECRET,
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: true,
      maxAge: sessionTtl,
    },
  });
}

function updateUserSession(
  user: any,
  tokens: client.TokenEndpointResponse & client.TokenEndpointResponseHelpers
) {
  user.claims = tokens.claims();
  user.access_token = tokens.access_token;
  user.refresh_token = tokens.refresh_token;
  user.expires_at = user.claims?.exp;
}

async function upsertUser(claims: any) {
  await authStorage.upsertUser({
    id: claims["sub"],
    email: claims["email"],
    firstName: claims["first_name"],
    lastName: claims["last_name"],
    profileImageUrl: claims["profile_image_url"],
  });
}

export async function setupAuth(app: Express) {
  try {
    // Verify required environment variables exist
    if (!process.env.REPL_ID) {
      throw new Error("Missing required environment variable: REPL_ID");
    }
    if (!process.env.SESSION_SECRET) {
      throw new Error("Missing required environment variable: SESSION_SECRET");
    }
    if (!process.env.DATABASE_URL) {
      throw new Error("Missing required environment variable: DATABASE_URL");
    }

    console.log("Environment variables validated");

    app.set("trust proxy", 1);
    app.use(getSession());
    app.use(passport.initialize());
    app.use(passport.session());

    // Pre-load OIDC config to catch errors early
    const config = await getOidcConfig();
    console.log("OIDC config loaded successfully");

    const verify: VerifyFunction = async (
      tokens: client.TokenEndpointResponse & client.TokenEndpointResponseHelpers,
      verified: passport.AuthenticateCallback
    ) => {
      try {
        const user = {};
        updateUserSession(user, tokens);
        await upsertUser(tokens.claims());
        verified(null, user);
      } catch (error) {
        console.error("Verify callback error:", error);
        verified(error as any);
      }
    };

    // Keep track of registered strategies
    const registeredStrategies = new Set<string>();

    const getCallbackDomain = (req: any): string => {
      const host = req.get("x-forwarded-host") || req.get("host") || req.hostname;
      return host.split(":")[0];
    };

    const ensureStrategy = (domain: string) => {
      const strategyName = `replitauth:${domain}`;
      if (!registeredStrategies.has(strategyName)) {
        try {
          const strategy = new Strategy(
            {
              client: config,
              params: {
                scope: "openid email profile offline_access",
              },
              callbackURL: `https://${domain}/api/callback`,
            },
            verify
          );
          passport.use(strategy);
          registeredStrategies.add(strategyName);
          console.log(`Registered strategy for domain: ${domain}`);
        } catch (error) {
          console.error(`Failed to register strategy for domain ${domain}:`, error);
          throw error;
        }
      }
    };

    passport.serializeUser((user: Express.User, cb) => {
      try {
        cb(null, user);
      } catch (error) {
        cb(error);
      }
    });
    passport.deserializeUser((user: Express.User, cb) => {
      try {
        cb(null, user);
      } catch (error) {
        cb(error);
      }
    });

    app.get("/api/login", async (req, res, next) => {
      try {
        const domain = getCallbackDomain(req);
        console.log(`Login request from domain: ${domain}`);
        ensureStrategy(domain);
        passport.authenticate(`replitauth:${domain}`, {
          prompt: "login consent",
          scope: ["openid", "email", "profile", "offline_access"],
        })(req, res, (err) => {
          if (err) {
            console.error("Passport authenticate error in login:", err);
            res.status(500).json({ message: "Authentication initiation failed", error: err.message });
          }
        });
      } catch (error) {
        console.error("Login route error:", error);
        res.status(500).json({ message: "Login route error", error: error instanceof Error ? error.message : String(error) });
      }
    });

    app.get("/api/callback", async (req, res, next) => {
      try {
        const domain = getCallbackDomain(req);
        console.log(`Callback request from domain: ${domain}`, { query: req.query });
        ensureStrategy(domain);
        passport.authenticate(`replitauth:${domain}`, (err: any, user: any, info: any) => {
          if (err) {
            console.error("Passport callback error:", err);
            return res.status(500).json({ message: "Authentication error", error: err.message });
          }
          if (!user) {
            console.error("Auth callback: no user returned", info);
            return res.status(401).json({ message: "Authentication failed", info });
          }
          console.log("User authenticated successfully:", { id: user.claims?.sub });
          req.logIn(user, (loginErr) => {
            if (loginErr) {
              console.error("Session login error:", loginErr);
              return res.status(500).json({ message: "Session error", error: loginErr.message });
            }
            return res.redirect("/");
          });
        })(req, res, (err) => {
          if (err) {
            console.error("Passport authenticate error in callback:", err);
            res.status(500).json({ message: "Callback authentication error", error: err.message });
          }
        });
      } catch (error) {
        console.error("Callback route error:", error);
        res.status(500).json({ message: "Callback route error", error: error instanceof Error ? error.message : String(error) });
      }
    });

    app.get("/api/logout", (req, res) => {
      const domain = getCallbackDomain(req);
      req.logout(() => {
        res.redirect(
          client.buildEndSessionUrl(config, {
            client_id: process.env.REPL_ID!,
            post_logout_redirect_uri: `https://${domain}`,
          }).href
        );
      });
    });
  } catch (error) {
    console.error("Failed to setup authentication:", error);
    throw error;
  }
}

export const isAuthenticated: RequestHandler = async (req, res, next) => {
  const user = req.user as any;

  if (!req.isAuthenticated() || !user || !user.expires_at) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  const now = Math.floor(Date.now() / 1000);
  if (now <= user.expires_at) {
    return next();
  }

  const refreshToken = user.refresh_token;
  if (!refreshToken) {
    res.status(401).json({ message: "Unauthorized" });
    return;
  }

  try {
    const config = await getOidcConfig();
    const tokenResponse = await client.refreshTokenGrant(config, refreshToken);
    updateUserSession(user, tokenResponse);
    return next();
  } catch (error) {
    res.status(401).json({ message: "Unauthorized" });
    return;
  }
};
