// Generative AI & Machine Learning Course Data — level metadata only (D6).
// Lesson bodies live in lessons/<level>/<id>.json (single source of truth);
// lessons-fallback.js (generated) provides the offline fallback copy.

const COURSE_DATA = {
    meta: {
        title: "Generative AI & Machine Learning Course",
        description: "AI/ML course from foundations to applied LLM systems and research topics",
        version: "2.7.0",
        totalLessons: 0,
        levels: ["beginner", "intermediate", "advanced", "expert", "research"]
    },

    levels: {
        beginner: {
            name: "AI & ML Foundations",
            description: "AI & ML foundations, responsible AI, and an optional math refresher",
            color: "#10b981",
            icon: "🎓",
            lessons: {}
        },
        intermediate: {
            name: "Applied Machine Learning",
            description: "Classic ML with scikit-learn and MLOps basics",
            color: "#3b82f6",
            icon: "🔧",
            lessons: {}
        },
        advanced: {
            name: "Deep Learning & Transformers",
            description: "Deep learning, transformers, embeddings, and transfer learning",
            color: "#8b5cf6",
            icon: "🧠",
            lessons: {}
        },
        expert: {
            name: "LLM Systems & Applications",
            description: "LangChain, LLM applications, and the quantum-AI frontier",
            color: "#f97316",
            icon: "🚀",
            lessons: {}
        },
        research: {
            name: "Research Topics",
            description: "AI agents, multi-agent systems, and open research questions",
            color: "#ef4444",
            icon: "🔬",
            lessons: {}
        }
    }
};

COURSE_DATA.meta.totalLessons = 0;
for (const levelKey in COURSE_DATA.levels) {
    const level = COURSE_DATA.levels[levelKey];
    if (level.lessons) COURSE_DATA.meta.totalLessons += Object.keys(level.lessons).length;
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = COURSE_DATA;
}
