module.exports=[(()=>{"use strict";return["[project]/app/api/mindmap/route.ts [app-route] (ecmascript)",((__turbopack_context__) => {


__turbopack_context__.s([
    "POST",
    ()=>POST,
    "maxDuration",
    ()=>maxDuration
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$server$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/server.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$v4$2f$classic$2f$external$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__z__$2e$object$3e$__ = __turbopack_context__.i("[project]/node_modules/zod/v4/classic/external.js [app-route] (ecmascript) <export * as z .object>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$v4$2f$classic$2f$external$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__z__$2e$string$3e$__ = __turbopack_context__.i("[project]/node_modules/zod/v4/classic/external.js [app-route] (ecmascript) <export * as z .string>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$v4$2f$classic$2f$external$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__z__$2e$array$3e$__ = __turbopack_context__.i("[project]/node_modules/zod/v4/classic/external.js [app-route] (ecmascript) <export * as z .array>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$v4$2f$classic$2f$external$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__z__$2e$enum$3e$__ = __turbopack_context__.i("[project]/node_modules/zod/v4/classic/external.js [app-route] (ecmascript) <export * as z .enum>");
var __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$ai$2f$openrouter$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/lib/ai/openrouter.ts [app-route] (ecmascript)");
;
;
;
const maxDuration = 60;
const MindMapSchema = __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$v4$2f$classic$2f$external$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__z__$2e$object$3e$__["z"].object({
    center: __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$v4$2f$classic$2f$external$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__z__$2e$string$3e$__["z"].string().min(1),
    ibFocus: __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$v4$2f$classic$2f$external$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__z__$2e$string$3e$__["z"].string().optional(),
    branches: __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$v4$2f$classic$2f$external$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__z__$2e$array$3e$__["z"].array(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$v4$2f$classic$2f$external$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__z__$2e$object$3e$__["z"].object({
        label: __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$v4$2f$classic$2f$external$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__z__$2e$string$3e$__["z"].string().min(1),
        color: __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$v4$2f$classic$2f$external$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__z__$2e$enum$3e$__["z"].enum([
            "violet",
            "emerald",
            "sky",
            "amber",
            "rose"
        ]),
        subtopics: __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$v4$2f$classic$2f$external$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__z__$2e$array$3e$__["z"].array(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$v4$2f$classic$2f$external$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__z__$2e$object$3e$__["z"].object({
            label: __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$v4$2f$classic$2f$external$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__z__$2e$string$3e$__["z"].string().min(1),
            details: __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$v4$2f$classic$2f$external$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__z__$2e$array$3e$__["z"].array(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$v4$2f$classic$2f$external$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__z__$2e$string$3e$__["z"].string().min(1)).min(1).max(3)
        })).min(2).max(3)
    })).min(3).max(5)
});
const SYSTEM_PROMPT = `You are an IB Diploma Programme curriculum tutor.
Output ONLY a single raw JSON object (no markdown, no intro text, no trailing notes).

Schema:
{
  "center": "Short Topic Title",
  "ibFocus": "One-sentence IB syllabus or exam connection",
  "branches": [
    {
      "label": "PILLAR NAME",
      "color": "violet" | "emerald" | "sky" | "amber" | "rose",
      "subtopics": [
        {
          "label": "Sub-concept",
          "details": ["Short IB fact/mechanism", "Contrast or example"]
        }
      ]
    }
  ]
}

Rules:
- 4 main branches with distinct colors ("violet", "emerald", "sky", "amber").
- 2 to 3 subtopics per branch, and 2 short details per subtopic.
- Go beyond the summary with accurate IB concepts, mechanisms, and exam links.
- Keep every string concise (2-7 words).`;
function extractJson(raw) {
    const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start === -1 || end === -1) {
        throw new Error("Model did not return valid mind map JSON.");
    }
    return MindMapSchema.parse(JSON.parse(cleaned.slice(start, end + 1)));
}
function buildFallbackMap(topic, rawBullets) {
    const colors = [
        "violet",
        "emerald",
        "sky",
        "amber"
    ];
    const items = rawBullets.length > 0 ? rawBullets : [
        topic
    ];
    const branches = items.slice(0, 4).map((b, idx)=>{
        const clean = b.replace(/^Key concept:\s*/i, "").trim();
        const clauses = clean.split(/[,;—–-]|\b(?:where|which|giving|leading|through)\b/i).map((s)=>s.trim()).filter((s)=>s.length > 4);
        const hubWords = clean.split(/\s+/).slice(0, 3).join(" ").toUpperCase();
        return {
            label: hubWords || `CONCEPT ${idx + 1}`,
            color: colors[idx % colors.length],
            subtopics: [
                {
                    label: "Core Mechanism",
                    details: [
                        clauses[0]?.slice(0, 45) || clean.slice(0, 45),
                        clauses[1]?.slice(0, 45) || "Identify key structural features"
                    ]
                },
                {
                    label: "IB Exam Link",
                    details: [
                        clauses[2]?.slice(0, 45) || "Explain cause-and-effect in Paper 2",
                        "Compare with related syllabus models"
                    ]
                }
            ]
        };
    });
    while(branches.length < 3){
        const idx = branches.length;
        branches.push({
            label: idx === 1 ? "EVIDENCE & DATA" : "IB PAPER 2 FOCUS",
            color: colors[idx % colors.length],
            subtopics: [
                {
                    label: "Key Evaluation",
                    details: [
                        "Outline supporting evidence",
                        "State limitations of the model"
                    ]
                },
                {
                    label: "Command Terms",
                    details: [
                        "Distinguish vs. Explain",
                        "Link structure to function"
                    ]
                }
            ]
        });
    }
    return {
        center: topic.split(/\s+/).slice(0, 4).join(" "),
        ibFocus: "IB Diploma Concept Breakdown — click any node to inspect or expand.",
        branches
    };
}
async function POST(request) {
    const body = await request.json().catch(()=>null);
    const topic = typeof body?.topic === "string" ? body.topic.trim() : "";
    const material = typeof body?.material === "string" ? body.material.trim() : "";
    const rawBullets = Array.isArray(body?.bullets) ? body.bullets.filter((b)=>typeof b === "string") : [];
    const bullets = rawBullets.join("\n- ");
    const expandBranch = typeof body?.expandBranch === "string" ? body.expandBranch.trim() : "";
    const apiKey = typeof body?.apiKey === "string" && body.apiKey.trim() || process.env.OPENROUTER_API_KEY || "";
    if (!apiKey) {
        return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$server$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["NextResponse"].json({
            ok: false,
            error: "Missing OpenRouter API key."
        }, {
            status: 400
        });
    }
    if (!topic && !material) {
        return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$server$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["NextResponse"].json({
            ok: false,
            error: "Missing study topic."
        }, {
            status: 400
        });
    }
    const userPrompt = expandBranch ? `Expand "${expandBranch}" under topic "${topic}" into an IB mind map.\nContext:\n${(material || bullets).slice(0, 2500)}` : `Topic: ${topic}\nSummary:\n- ${bullets}\nNotes:\n${material.slice(0, 2500)}\nBuild an IB revision mind map expanding on these concepts.`;
    try {
        const result = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$ai$2f$openrouter$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["runAgent"])("summary", apiKey, SYSTEM_PROMPT, userPrompt, extractJson, 0.3);
        if (!result.ok) {
            return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$server$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["NextResponse"].json({
                ok: true,
                data: buildFallbackMap(expandBranch || topic, rawBullets),
                model: "fallback-structured"
            });
        }
        return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$server$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["NextResponse"].json({
            ok: true,
            data: result.data,
            model: result.model
        });
    } catch (err) {
        if (err instanceof __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$ai$2f$openrouter$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["AuthError"]) {
            return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$server$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["NextResponse"].json({
                ok: false,
                error: err.message
            }, {
                status: 401
            });
        }
        return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$server$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["NextResponse"].json({
            ok: true,
            data: buildFallbackMap(expandBranch || topic, rawBullets),
            model: "fallback-structured"
        });
    }
}
}),"[project]/lib/ai/models.ts [app-route] (ecmascript)",((__turbopack_context__) => {


__turbopack_context__.s([
    "MODELS",
    ()=>MODELS,
    "OPENROUTER_URL",
    ()=>OPENROUTER_URL,
    "TIMEOUTS_MS",
    ()=>TIMEOUTS_MS
]);
const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const TIMEOUTS_MS = [
    18_000,
    18_000
];
const MODELS = {
    summary: [
        "z-ai/glm-5.3:free",
        "openrouter/free"
    ],
    tutor: [
        "z-ai/glm-5.3:free",
        "openrouter/free"
    ],
    quiz: [
        "z-ai/glm-5.3:free",
        "openrouter/free"
    ],
    analogy: [
        "z-ai/glm-5.3:free",
        "openrouter/free"
    ],
    diagnose: [
        "z-ai/glm-5.3:free",
        "openrouter/free"
    ]
};
}),"[project]/lib/ai/openrouter.ts [app-route] (ecmascript)",((__turbopack_context__) => {


__turbopack_context__.s([
    "AuthError",
    ()=>AuthError,
    "runAgent",
    ()=>runAgent
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$ai$2f$models$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/lib/ai/models.ts [app-route] (ecmascript)");
;
class AuthError extends Error {
}
const sleep = (ms)=>new Promise((resolve)=>setTimeout(resolve, ms));
// Serialize calls slightly so free endpoints aren't hit all at the exact same moment.
let queue = Promise.resolve();
function enqueue(fn, gapMs = 900) {
    const run = queue.then(async ()=>{
        const result = await fn();
        await sleep(gapMs);
        return result;
    });
    queue = run.catch(()=>{});
    return run;
}
async function callModel(apiKey, model, system, user, timeoutMs, temperature) {
    const response = await fetch(__TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$ai$2f$models$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["OPENROUTER_URL"], {
        method: "POST",
        headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
            "X-Title": "TraceLearn"
        },
        body: JSON.stringify({
            model,
            messages: [
                {
                    role: "system",
                    content: system
                },
                {
                    role: "user",
                    content: user
                }
            ],
            temperature,
            max_tokens: 8000
        }),
        signal: AbortSignal.timeout(timeoutMs)
    });
    if (response.status === 401) {
        throw new AuthError("OpenRouter rejected the API key.");
    }
    const body = await response.json().catch(()=>null);
    if (!response.ok || body?.error) {
        const status = body?.error?.code ?? response.status;
        if (status === 429) {
            throw new Error("Free rate limit reached. Wait a minute; if it persists, today's quota may be used up.");
        }
        throw new Error(body?.error?.message ?? `OpenRouter error ${status}`);
    }
    const msg = body?.choices?.[0]?.message;
    const content = typeof msg?.content === "string" && msg.content.trim() ? msg.content : typeof msg?.reasoning_content === "string" && msg.reasoning_content.trim() ? msg.reasoning_content : typeof msg?.reasoning === "string" && msg.reasoning.trim() ? msg.reasoning : "";
    if (!content.trim()) {
        throw new Error("Model returned an empty reply.");
    }
    return {
        content,
        model: body.model ?? model
    };
}
async function runAgent(name, apiKey, system, user, parse, temperature = 0.4) {
    return enqueue(async ()=>{
        let lastError = "Unknown error";
        for (const [attempt, model] of __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$ai$2f$models$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["MODELS"][name].entries()){
            try {
                const reply = await callModel(apiKey, model, system, user, __TURBOPACK__imported__module__$5b$project$5d2f$lib$2f$ai$2f$models$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["TIMEOUTS_MS"][attempt], temperature);
                return {
                    ok: true,
                    data: parse(reply.content),
                    model: reply.model
                };
            } catch (error) {
                lastError = error instanceof Error && error.name === "TimeoutError" ? "The model took too long to reply." : error instanceof Error ? error.message : String(error);
                console.error(`[${name}] ${model} (try ${attempt + 1}): ${lastError}`);
                if (error instanceof AuthError) return {
                    ok: false,
                    error: lastError
                };
                if (lastError.includes("Free rate limit reached")) {
                    await sleep(1500);
                }
            }
        }
        return {
            ok: false,
            error: lastError
        };
    });
}
})]})(),"[externals]/crypto [external] (crypto, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("crypto", () => require("crypto"));

module.exports = mod;
}),"[externals]/next/dist/compiled/@opentelemetry/api [external] (next/dist/compiled/@opentelemetry/api, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/compiled/@opentelemetry/api", () => require("next/dist/compiled/@opentelemetry/api"));

module.exports = mod;
}),"[externals]/next/dist/compiled/next-server/app-page-turbo.runtime.dev.js [external] (next/dist/compiled/next-server/app-page-turbo.runtime.dev.js, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/compiled/next-server/app-page-turbo.runtime.dev.js", () => require("next/dist/compiled/next-server/app-page-turbo.runtime.dev.js"));

module.exports = mod;
}),"[externals]/next/dist/compiled/next-server/app-route-turbo.runtime.dev.js [external] (next/dist/compiled/next-server/app-route-turbo.runtime.dev.js, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/compiled/next-server/app-route-turbo.runtime.dev.js", () => require("next/dist/compiled/next-server/app-route-turbo.runtime.dev.js"));

module.exports = mod;
}),"[externals]/next/dist/server/app-render/action-async-storage.external.js [external] (next/dist/server/app-render/action-async-storage.external.js, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/server/app-render/action-async-storage.external.js", () => require("next/dist/server/app-render/action-async-storage.external.js"));

module.exports = mod;
}),"[externals]/next/dist/server/app-render/after-task-async-storage.external.js [external] (next/dist/server/app-render/after-task-async-storage.external.js, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/server/app-render/after-task-async-storage.external.js", () => require("next/dist/server/app-render/after-task-async-storage.external.js"));

module.exports = mod;
}),"[externals]/next/dist/server/app-render/work-async-storage.external.js [external] (next/dist/server/app-render/work-async-storage.external.js, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/server/app-render/work-async-storage.external.js", () => require("next/dist/server/app-render/work-async-storage.external.js"));

module.exports = mod;
}),"[externals]/next/dist/server/app-render/work-unit-async-storage.external.js [external] (next/dist/server/app-render/work-unit-async-storage.external.js, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/server/app-render/work-unit-async-storage.external.js", () => require("next/dist/server/app-render/work-unit-async-storage.external.js"));

module.exports = mod;
}),"[externals]/next/dist/server/runtime-reacts.external.js [external] (next/dist/server/runtime-reacts.external.js, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/server/runtime-reacts.external.js", () => require("next/dist/server/runtime-reacts.external.js"));

module.exports = mod;
}),"[externals]/next/dist/shared/lib/no-fallback-error.external.js [external] (next/dist/shared/lib/no-fallback-error.external.js, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/shared/lib/no-fallback-error.external.js", () => require("next/dist/shared/lib/no-fallback-error.external.js"));

module.exports = mod;
}),"[externals]/node:stream [external] (node:stream, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("node:stream", () => require("node:stream"));

module.exports = mod;
}),"[externals]/path [external] (path, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("path", () => require("path"));

module.exports = mod;
})];

//# sourceMappingURL=%5Broot-of-the-server%5D__06yzkm4d8vxpk._.js.map