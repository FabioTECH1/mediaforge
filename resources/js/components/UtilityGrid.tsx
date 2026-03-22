import { motion } from "framer-motion";
import { Link } from "@inertiajs/react";
import { FileStack, Sheet, ScanText, ImageDown, Shrink, AudioLines } from "lucide-react";
import { tools, type UtilityTool } from "@/lib/mock";

const iconMap: Record<string, React.ElementType> = {
  FileStack, Sheet, ScanText, ImageDown, Shrink, AudioLines,
};

const categoryColors: Record<string, string> = {
  pdf: "text-red-400",
  image: "text-sky-400",
  audio: "text-emerald-400",
};

function ToolCard({ tool, index }: { tool: UtilityTool; index: number }) {
  const Icon = iconMap[tool.icon];
  return (
    <motion.div
      initial={{ opacity: 0, y: 14, filter: "blur(4px)" }}
      whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.55, delay: 0.06 * index, ease: [0.16, 1, 0.3, 1] }}
    >
      <Link
        href={route('tool.show', { toolId: tool.id })}
        className="group flex flex-col items-start gap-3 rounded-xl border border-border bg-card p-5 text-left shadow-sm shadow-black/10 transition-all duration-200 hover:border-primary/30 hover:shadow-md hover:shadow-primary/5 active:scale-[0.97]"
      >
      <div className={`rounded-lg bg-secondary p-2.5 ${categoryColors[tool.category]}`}>
        <Icon className="h-5 w-5" />
      </div>
      <div>
        <h3 className="text-sm font-semibold text-foreground">{tool.title}</h3>
        <p className="mt-0.5 text-xs text-muted-foreground">{tool.description}</p>
      </div>
      </Link>
    </motion.div>
  );
}

export function UtilityGrid() {
  return (
    <section className="py-16">
      <div className="container mx-auto max-w-3xl">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="mb-8 text-center"
        >
          <h2 className="text-2xl font-bold md:text-3xl">Utility Suite</h2>
          <p className="mt-2 text-sm text-muted-foreground">PDF, image & audio tools — all client-side.</p>
        </motion.div>

        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
          {tools.map((tool, i) => (
            <ToolCard key={tool.id} tool={tool} index={i} />
          ))}
        </div>
      </div>
    </section>
  );
}
