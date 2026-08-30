import { motion } from "framer-motion";
import { Link, usePage } from "@inertiajs/react";
import { FileStack, Sheet, ScanText, ImageDown, Shrink, AudioLines } from "lucide-react";
import { route } from "ziggy-js";
import { tools, type UtilityTool } from "@/lib/mock";

const iconMap: Record<string, React.ElementType> = {
  FileStack, Sheet, ScanText, ImageDown, Shrink, AudioLines,
};

const categoryColors: Record<string, string> = {
  pdf: "text-red-400",
  image: "text-sky-400",
  audio: "text-emerald-400",
};

function ToolCard({ tool, index, ziggyConfig }: { tool: UtilityTool; index: number; ziggyConfig: any }) {
  const Icon = iconMap[tool.icon];
  const isComingSoon = tool.availability === "coming-soon";
  const content = (
    <>
      <div className={`rounded-lg bg-secondary p-2.5 ${categoryColors[tool.category]}`}>
        <Icon className="h-5 w-5" />
      </div>
      <div className="min-w-0">
        <h3 className="text-sm font-semibold text-foreground">{tool.title}</h3>
        <p className="mt-0.5 text-xs text-muted-foreground">{tool.description}</p>
      </div>
    </>
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 14, filter: "blur(4px)" }}
      whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.55, delay: 0.06 * index, ease: [0.16, 1, 0.3, 1] }}
      className="relative"
    >
      {isComingSoon ? (
        <div
          aria-disabled="true"
          className="relative flex min-h-full cursor-not-allowed flex-row items-start gap-3 overflow-hidden rounded-xl border border-border bg-card p-4 text-left shadow-sm shadow-black/10 sm:flex-col sm:p-5"
        >
          {content}
          <div className="absolute inset-0 flex items-center justify-center bg-card/75 backdrop-blur-[1px]">
            <span className="rounded-full border border-primary/30 bg-background/95 px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-primary shadow-sm">
              Coming soon
            </span>
          </div>
        </div>
      ) : (
        <Link
          href={route("tool.show", { toolId: tool.id }, false, ziggyConfig)}
          className="group flex min-h-full flex-row items-start gap-3 rounded-xl border border-border bg-card p-4 text-left shadow-sm shadow-black/10 transition-all duration-200 hover:border-primary/30 hover:shadow-md hover:shadow-primary/5 active:scale-[0.97] sm:flex-col sm:p-5"
        >
          {content}
        </Link>
      )}
    </motion.div>
  );
}

export function UtilityGrid() {
  const { props } = usePage();
  const ziggyConfig = props.ziggy as any;

  return (
    <section id="tools" className="scroll-mt-20 px-4 py-12 sm:px-6 sm:py-16">
      <div className="container mx-auto max-w-3xl">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="mb-8 text-center"
        >
          <h2 className="text-2xl font-bold md:text-3xl">Utility Suite</h2>
          <p className="mt-2 text-sm text-muted-foreground">PDF, image & audio tools in one place.</p>
        </motion.div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 md:gap-4">
          {tools.map((tool, i) => (
            <ToolCard key={tool.id} tool={tool} index={i} ziggyConfig={ziggyConfig} />
          ))}
        </div>
      </div>
    </section>
  );
}
