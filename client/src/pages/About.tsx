import { Header } from "@/components/Header";

export default function About() {
  return (
    <div className="min-h-screen bg-white">
      <div className="relative p-6 md:p-10 flex justify-between items-start z-50 select-none">
        <Header />
      </div>

      <main className="max-w-6xl mx-auto px-6 md:px-10 pt-24 pb-16">
        <div className="flex flex-col md:flex-row gap-10 md:gap-16">
          <div className="md:w-1/2">
            <div className="aspect-[4/3] bg-gray-100 border border-gray-100 flex items-center justify-center overflow-hidden">
              <img
                src="https://images.unsplash.com/photo-1503387762-592deb58ef4e?w=800&auto=format"
                alt="Architectural rendering"
                className="w-full h-full object-cover"
                data-testid="img-about"
              />
            </div>
          </div>
          <div className="md:w-1/2 flex flex-col justify-center">
            <h2 className="text-2xl md:text-3xl font-bold mb-6 tracking-tight" data-testid="text-about-title">
              about the project
            </h2>
            <div className="space-y-4 text-gray-600 text-sm leading-relaxed" data-testid="text-about-description">
              <p>
                Death and Taxes is a digital archive of student architectural work
                exploring the Memorial Drive Greenway. The project brings together
                computational design, 3D modeling, and interactive web technologies
                to create an accessible gallery of student proposals.
              </p>
              <p>
                Each model in the collection represents a unique response to the
                site conditions, programmatic requirements, and design challenges
                posed by the Memorial Drive corridor. Students were tasked with
                developing proposals that engage with the existing urban fabric
                while introducing new spatial experiences.
              </p>
              <p>
                The interactive viewer allows visitors to explore each model in
                three dimensions, understanding spatial relationships and design
                intentions in ways that traditional presentation methods cannot
                capture.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
