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

  const cardInner = (
    <>
      <div className={`mt-0.5 shrink-0 ${isComingSoon ? "text-[#8B9299]" : "text-[#00F5FC]"}`}>
        <Icon className="h-6 w-6 stroke-[1.75]" />
      </div>
      <div className="min-w-0 flex-1 text-left">
        <h3 className="text-[15px] font-medium leading-tight text-[#F2F3F4]">{tool.title}</h3>
        <p className="mt-1 text-[13px] leading-relaxed text-[#8B9299]">{tool.description}</p>
      </div>
      {isComingSoon && (
        <span className="shrink-0 self-start rounded border border-[#E9A23B]/30 bg-[#E9A23B]/10 px-2 py-0.5 text-[11px] font-medium text-[#E9A23B]">
          Coming soon
        </span>
      )}
    </>
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.4, delay: 0.04 * index, ease: [0.16, 1, 0.3, 1] }}
    >
      {isComingSoon ? (
        <div
          aria-disabled="true"
          className="relative flex min-h-[5.5rem] items-start gap-4 rounded-lg border border-[#262B31] bg-[#14171B] p-4.5 opacity-50 cursor-not-allowed sm:p-5"
        >
          {cardInner}
        </div>
      ) : (
        <Link
          href={route("tool.show", { toolId: tool.id }, false, ziggyConfig)}
          className="group flex min-h-[5.5rem] items-start gap-4 rounded-lg border border-[#262B31] bg-[#14171B] p-4.5 transition-colors duration-150 hover:border-[#3A414A] hover:bg-[#181C22] active:bg-[#14171B] sm:p-5"
        >
          {cardInner}
        </Link>
      )}
    </motion.div>
  );
}

export function UtilityGrid() {
  const { props } = usePage();
  const ziggyConfig = props.ziggy as any;

  return (
    <section id="tools" className="scroll-mt-16 px-4 py-12 sm:px-6 sm:py-16">
      <div className="container mx-auto max-w-4xl">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="mb-6 text-left"
        >
          <h2 className="font-display text-xl font-semibold text-[#F2F3F4] sm:text-2xl">Utility Suite</h2>
          <p className="mt-1 text-sm text-[#8B9299]">PDF, image & audio tools in one place.</p>
        </motion.div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4">
          {tools.map((tool, i) => (
            <ToolCard key={tool.id} tool={tool} index={i} ziggyConfig={ziggyConfig} />
          ))}
        </div>
      </div>
    </section>
  );
}
