"use strict";
/* SkillMatch AI engine: resume parsing + intelligent skill matching.
   Pure functions, shared by browser UI and Node tests. */

const SKILL_ALIASES = {
  JavaScript: ["javascript", "js", "ecmascript"],
  TypeScript: ["typescript", "ts"],
  React: ["react", "react.js", "reactjs"],
  "Next.js": ["next.js", "nextjs", "next js"],
  "Node.js": ["node.js", "nodejs", "node js"],
  Express: ["express", "express.js"],
  Python: ["python"],
  FastAPI: ["fastapi", "fast api"],
  Django: ["django"],
  Flask: ["flask"],
  Java: ["java"],
  "Spring Boot": ["spring boot", "springboot"],
  "C++": ["c++", "cpp"],
  "C#": ["c#", "csharp"],
  ".NET": [".net", "dotnet", "asp.net"],
  PHP: ["php"],
  Laravel: ["laravel"],
  SQL: ["sql"],
  MySQL: ["mysql"],
  PostgreSQL: ["postgresql", "postgres"],
  MongoDB: ["mongodb", "mongo"],
  Redis: ["redis"],
  HTML: ["html", "html5"],
  CSS: ["css", "css3"],
  Tailwind: ["tailwind", "tailwindcss"],
  "REST API": ["rest api", "restful", "rest apis"],
  GraphQL: ["graphql"],
  Docker: ["docker"],
  Kubernetes: ["kubernetes", "k8s"],
  AWS: ["aws", "amazon web services"],
  Azure: ["azure"],
  GCP: ["gcp", "google cloud"],
  Git: ["git", "github", "gitlab"],
  "CI/CD": ["ci/cd", "cicd", "continuous integration"],
  Linux: ["linux", "ubuntu"],
  "Machine Learning": ["machine learning", "ml models", "ml"],
  "Deep Learning": ["deep learning", "neural networks", "neural network"],
  NLP: ["nlp", "natural language processing"],
  "Computer Vision": ["computer vision", "opencv"],
  TensorFlow: ["tensorflow"],
  PyTorch: ["pytorch"],
  "scikit-learn": ["scikit-learn", "sklearn"],
  Pandas: ["pandas"],
  NumPy: ["numpy"],
  "Data Analysis": ["data analysis", "data analytics"],
  "Power BI": ["power bi", "powerbi"],
  Tableau: ["tableau"],
  Excel: ["excel", "microsoft excel"],
  Flutter: ["flutter"],
  Dart: ["dart"],
  Kotlin: ["kotlin"],
  Swift: ["swift"],
  "React Native": ["react native"],
  Android: ["android"],
  iOS: ["ios"],
  Firebase: ["firebase"],
  Testing: ["unit testing", "jest", "pytest", "testing"],
  Agile: ["agile", "scrum"],
  Figma: ["figma"],
  "UI/UX": ["ui/ux", "ux design", "ui design"],
  WordPress: ["wordpress"],
  Shopify: ["shopify"],
  SEO: ["seo"],
  "Cyber Security": ["cyber security", "cybersecurity", "information security"],
  Networking: ["networking", "tcp/ip", "ccna"],
  Blockchain: ["blockchain", "solidity", "web3"],
  "Data Structures": ["data structures", "algorithms", "dsa"],
  OOP: ["oop", "object oriented", "object-oriented"],
  DBMS: ["dbms", "database management"],
  "System Design": ["system design"],
  Microservices: ["microservices", "micro-services"],
};

/* Related-skill graph: partial credit when a related skill is present. */
const RELATED = {
  React: ["Next.js", "React Native", "JavaScript"],
  "Next.js": ["React"],
  "Node.js": ["Express", "JavaScript"],
  Express: ["Node.js"],
  FastAPI: ["Python", "Flask", "Django"],
  Django: ["Python", "Flask"],
  Flask: ["Python", "FastAPI"],
  PostgreSQL: ["MySQL", "SQL"],
  MySQL: ["PostgreSQL", "SQL"],
  MongoDB: ["Redis"],
  TypeScript: ["JavaScript"],
  JavaScript: ["TypeScript"],
  TensorFlow: ["PyTorch", "Deep Learning"],
  PyTorch: ["TensorFlow", "Deep Learning"],
  "Machine Learning": ["Deep Learning", "scikit-learn", "Data Analysis"],
  Flutter: ["Dart", "React Native"],
  Kotlin: ["Android", "Java"],
  Swift: ["iOS"],
  Docker: ["Kubernetes", "CI/CD"],
  AWS: ["Azure", "GCP"],
};

const EDUCATION_LEVELS = [
  { label: "PhD", rank: 5, patterns: ["phd", "ph.d", "doctorate"] },
  { label: "Master's", rank: 4, patterns: ["master", "msc", "m.sc", "mba", "mphil", "m.phil", "ms "] },
  { label: "Bachelor's", rank: 3, patterns: ["bachelor", "bsc", "b.sc", "bs ", "bcs", "bba", "be ", "b.e", "bscs", "bsse", "bsit"] },
  { label: "Diploma / Associate", rank: 2, patterns: ["diploma", "associate degree", "dae"] },
  { label: "Intermediate", rank: 1, patterns: ["intermediate", "fsc", "fa ", "a-level", "a level"] },
];

function normalise(text = "") {
  return ` ${String(text).toLowerCase().replace(/[^a-z0-9+#./\s-]/g, " ").replace(/\s+/g, " ")} `;
}

function extractSkills(text = "") {
  const haystack = normalise(text);
  const found = [];
  for (const [skill, aliases] of Object.entries(SKILL_ALIASES)) {
    const hit = aliases.some((alias) => {
      const needle = alias.toLowerCase();
      if (/^[a-z0-9 ]+$/.test(needle)) return haystack.includes(` ${needle} `);
      return haystack.includes(needle);
    });
    if (hit) found.push(skill);
  }
  return found;
}

function extractEmail(text = "") {
  const match = String(text).match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  return match ? match[0] : null;
}

function extractPhone(text = "") {
  const match = String(text).match(/(\+?\d[\d\s-]{8,}\d)/);
  return match ? match[1].trim() : null;
}

function extractLinks(text = "") {
  const links = String(text).match(/(https?:\/\/[^\s]+|(?:github|linkedin)\.com\/[^\s]+)/gi) || [];
  return [...new Set(links.map((l) => l.replace(/[),.]$/, "")))];
}

function extractName(text = "") {
  const lines = String(text).split(/\n/).map((l) => l.trim()).filter(Boolean);
  for (const line of lines.slice(0, 5)) {
    if (line.length > 40 || /@|http|resume|cv|curriculum/i.test(line)) continue;
    if (/^[A-Za-z][A-Za-z .'-]{2,}$/.test(line) && line.split(" ").length <= 4) return line;
  }
  return null;
}

function extractExperienceYears(text = "") {
  const lower = String(text).toLowerCase();
  let best = 0;
  const patterns = [
    /(\d+(?:\.\d+)?)\s*\+?\s*(?:years?|yrs?)\s+(?:of\s+)?(?:experience|exp)/g,
    /experience\s*(?:of|:)?\s*(\d+(?:\.\d+)?)\s*\+?\s*(?:years?|yrs?)/g,
  ];
  for (const pattern of patterns) {
    for (const match of lower.matchAll(pattern)) best = Math.max(best, Number(match[1]));
  }
  if (!best) {
    const years = [...lower.matchAll(/\b(20\d{2})\s*[-–—]\s*(20\d{2}|present|current|now)\b/g)];
    for (const [, start, end] of years) {
      const endYear = /present|current|now/.test(end) ? new Date().getFullYear() : Number(end);
      best = Math.max(best, endYear - Number(start));
    }
  }
  return best;
}

function extractEducation(text = "") {
  const haystack = normalise(text);
  for (const level of EDUCATION_LEVELS) {
    if (level.patterns.some((p) => haystack.includes(p))) return level;
  }
  return { label: "Not specified", rank: 0 };
}

function parseResume(text = "") {
  return {
    name: extractName(text),
    email: extractEmail(text),
    phone: extractPhone(text),
    links: extractLinks(text),
    skills: extractSkills(text),
    skillDepth: computeSkillDepth(text),
    experienceYears: extractExperienceYears(text),
    education: extractEducation(text).label,
    educationRank: extractEducation(text).rank,
    wordCount: String(text).split(/\s+/).filter(Boolean).length,
  };
}

function requiredExperience(jdText = "") {
  const match = String(jdText).toLowerCase().match(/(\d+(?:\.\d+)?)\s*\+?\s*(?:years?|yrs?)/);
  return match ? Number(match[1]) : 0;
}

/**
 * Match a parsed resume against a job description.
 * Score = 70% skills (related skills earn half credit)
 *       + 20% experience + 10% education.
 */
function matchResume(resume, jdText = "") {
  const requiredSkills = extractSkills(jdText);
  const candidateSkills = new Set(resume.skills || []);
  const matched = [];
  const related = [];
  const missing = [];
  const explanation = [];
  let skillPoints = 0;

  for (const skill of requiredSkills) {
    if (candidateSkills.has(skill)) {
      matched.push(skill);
      const depth = resume.skillDepth?.[skill];
      const points = depth ? depth.factor : 1;
      skillPoints += points;
      explanation.push({ skill, status: "matched", points,
        reason: depth ? `${depth.level} evidence (${depth.mentions} mention${depth.mentions > 1 ? "s" : ""}${depth.inExperience ? ", in experience/projects" : ""})` : "Present in resume" });
    } else {
      const via = (RELATED[skill] || []).find((r) => candidateSkills.has(r));
      if (via) {
        related.push({ skill, via });
        skillPoints += 0.5;
        explanation.push({ skill, status: "related", points: 0.5, reason: `Related skill ${via} present` });
      } else {
        missing.push(skill);
        explanation.push({ skill, status: "missing", points: 0, reason: "Not found in resume" });
      }
    }
  }

  const skillScore = requiredSkills.length ? (skillPoints / requiredSkills.length) * 100 : 0;
  const reqExp = requiredExperience(jdText);
  const expScore = reqExp ? Math.min(100, ((resume.experienceYears || 0) / reqExp) * 100) : 100;
  const jdEducation = extractEducation(jdText);
  const eduScore = jdEducation.rank
    ? Math.min(100, ((resume.educationRank || 0) / jdEducation.rank) * 100)
    : 100;

  const overall = Math.round(skillScore * 0.7 + expScore * 0.2 + eduScore * 0.1);
  const verdict =
    overall >= 80 ? "Strong match" :
    overall >= 60 ? "Good match" :
    overall >= 40 ? "Partial match" : "Weak match";

  const suggestions = [];
  if (missing.length) suggestions.push(`Add or learn: ${missing.slice(0, 5).join(", ")}`);
  if (reqExp && (resume.experienceYears || 0) < reqExp)
    suggestions.push(`Role asks ${reqExp}+ years; highlight projects/internships to close the gap.`);
  if (!resume.email) suggestions.push("Add a professional email address to the resume.");
  if (!resume.links?.length) suggestions.push("Add GitHub/LinkedIn links to strengthen the profile.");
  if (matched.length) suggestions.push(`Lead with your strongest matches: ${matched.slice(0, 4).join(", ")}.`);

  return {
    overall,
    verdict,
    skillScore: Math.round(skillScore),
    experienceScore: Math.round(expScore),
    educationScore: Math.round(eduScore),
    requiredSkills,
    matchedSkills: matched,
    relatedSkills: related,
    missingSkills: missing,
    requiredExperienceYears: reqExp,
    explanation,
    suggestions,
  };
}

function rankCandidates(candidates, jdText = "") {
  return candidates
    .map((candidate) => ({
      ...candidate,
      match: matchResume(candidate.parsed || parseResume(candidate.resumeText || ""), jdText),
    }))
    .sort((a, b) => b.match.overall - a.match.overall);
}

const api = {
  SKILL_ALIASES, RELATED, extractSkills, parseResume, matchResume, rankCandidates,
};
if (typeof module !== "undefined" && module.exports) module.exports = api;
if (typeof window !== "undefined") window.SkillMatcher = api;

/* ---- Advanced: TF-IDF semantic similarity + resume quality ---- */
const STOPWORDS = new Set(("the a an and or of to in for with on at by is are was were be been " +
  "i we you he she they it this that as from will would can could should have has had do does " +
  "our your their my me us them who what when where which while into over under per etc").split(" "));

function tokenize(text = "") {
  return String(text).toLowerCase().replace(/[^a-z0-9+#. ]/g, " ").split(/\s+/)
    .filter((w) => w.length > 2 && !STOPWORDS.has(w));
}

/** Cosine similarity over TF-IDF vectors of resume vs job description (0-100). */
function semanticSimilarity(resumeText = "", jdText = "") {
  const docs = [tokenize(resumeText), tokenize(jdText)];
  if (!docs[0].length || !docs[1].length) return 0;
  const vocab = new Map();
  docs.forEach((doc) => new Set(doc).forEach((w) => vocab.set(w, (vocab.get(w) || 0) + 1)));
  const vector = (doc) => {
    const tf = new Map();
    doc.forEach((w) => tf.set(w, (tf.get(w) || 0) + 1));
    const vec = new Map();
    tf.forEach((count, w) => {
      const idf = Math.log((1 + docs.length) / (1 + vocab.get(w))) + 1;
      vec.set(w, (count / doc.length) * idf);
    });
    return vec;
  };
  const [a, b] = docs.map(vector);
  let dot = 0, magA = 0, magB = 0;
  a.forEach((v, w) => { magA += v * v; if (b.has(w)) dot += v * b.get(w); });
  b.forEach((v) => { magB += v * v; });
  if (!magA || !magB) return 0;
  return Math.round((dot / (Math.sqrt(magA) * Math.sqrt(magB))) * 100);
}

const ACTION_VERBS = ["built", "developed", "designed", "implemented", "improved", "led", "created",
  "optimized", "automated", "delivered", "launched", "reduced", "increased", "managed", "integrated"];

/** Resume quality audit: completeness and impact signals (0-100). */
function resumeQuality(text = "", parsed = parseResume(text)) {
  const lower = String(text).toLowerCase();
  const checks = [
    { label: "Email address present", ok: Boolean(parsed.email), weight: 10 },
    { label: "Phone number present", ok: Boolean(parsed.phone), weight: 5 },
    { label: "GitHub/LinkedIn link", ok: parsed.links.length > 0, weight: 10 },
    { label: "Skills section (6+ skills)", ok: parsed.skills.length >= 6, weight: 15 },
    { label: "Experience mentioned", ok: parsed.experienceYears > 0 || /experience|intern/.test(lower), weight: 10 },
    { label: "Education mentioned", ok: parsed.educationRank > 0, weight: 10 },
    { label: "Projects section", ok: /project/.test(lower), weight: 10 },
    { label: "Quantified achievements (numbers/%)", ok: /\d+\s*%|\d+x|rs\.?\s?\d|increased|reduced/.test(lower), weight: 10 },
    { label: "Strong action verbs", ok: ACTION_VERBS.filter((v) => lower.includes(v)).length >= 3, weight: 10 },
    { label: "Good length (150-900 words)", ok: parsed.wordCount >= 150 && parsed.wordCount <= 900, weight: 10 },
  ];
  const score = checks.reduce((sum, c) => sum + (c.ok ? c.weight : 0), 0);
  const grade = score >= 85 ? "Excellent" : score >= 70 ? "Strong" : score >= 50 ? "Average" : "Needs work";
  return { score, grade, checks };
}

/** Full advanced analysis: parse + match + similarity + quality. */
function analyzeFull(resumeText = "", jdText = "") {
  const parsed = parseResume(resumeText);
  const match = matchResume(parsed, jdText);
  const similarity = semanticSimilarity(resumeText, jdText);
  const quality = resumeQuality(resumeText, parsed);
  const combined = Math.round(match.overall * 0.8 + similarity * 0.2);
  return { parsed, match, similarity, quality, combined };
}

Object.assign(api, { semanticSimilarity, resumeQuality, analyzeFull, tokenize });

/* ---- v0.3: expanded dictionary, skill depth, score explanation ---- */
Object.assign(SKILL_ALIASES, {
  Vue: ["vue", "vue.js", "vuejs"], Angular: ["angular"], Svelte: ["svelte"],
  jQuery: ["jquery"], Bootstrap: ["bootstrap"], Sass: ["sass", "scss"],
  Redux: ["redux"], "Material UI": ["material ui", "mui"], Vite: ["vite"],
  Webpack: ["webpack"], Babel: ["babel"], ESLint: ["eslint"],
  Ruby: ["ruby"], "Ruby on Rails": ["ruby on rails", "rails"],
  Go: ["golang", "go language"], Rust: ["rust"], SwiftUI: ["swiftui"],
  "ASP.NET": ["asp.net"], "Spring": ["spring framework"],
  "Express.js": ["expressjs"], NestJS: ["nestjs", "nest.js"],
  Fastify: ["fastify"], GraphQL2: ["apollo"], Prisma: ["prisma"],
  Sequelize: ["sequelize"], Mongoose: ["mongoose"], Supabase: ["supabase"],
  "SQL Server": ["sql server", "mssql"], Oracle: ["oracle database", "oracle sql"],
  SQLite: ["sqlite"], DynamoDB: ["dynamodb"], Elasticsearch: ["elasticsearch", "elastic search"],
  Kafka: ["kafka"], RabbitMQ: ["rabbitmq"], Nginx: ["nginx"], Apache: ["apache server"],
  Terraform: ["terraform"], Ansible: ["ansible"], Jenkins: ["jenkins"],
  "GitHub Actions": ["github actions"], "GitLab CI": ["gitlab ci"],
  Prometheus: ["prometheus"], Grafana: ["grafana"], Sentry: ["sentry"],
  Selenium: ["selenium"], Cypress: ["cypress"], Playwright: ["playwright"],
  Jest: ["jest"], Mocha: ["mocha"], Postman: ["postman"],
  "Manual Testing": ["manual testing"], "Automation Testing": ["automation testing", "test automation"],
  Jira: ["jira"], Confluence: ["confluence"], Trello: ["trello"], Slack: ["slack"],
  Photoshop: ["photoshop"], Illustrator: ["illustrator"], "Adobe XD": ["adobe xd"],
  Canva: ["canva"], "Video Editing": ["video editing", "premiere pro"],
  "Content Writing": ["content writing"], "Digital Marketing": ["digital marketing"],
  "Social Media Marketing": ["social media marketing"], "Email Marketing": ["email marketing"],
  "Google Analytics": ["google analytics"], "MS Office": ["ms office", "microsoft office"],
  "MS Word": ["ms word", "microsoft word"], PowerPoint: ["powerpoint", "ms powerpoint"],
  Accounting: ["accounting"], QuickBooks: ["quickbooks"], Tally: ["tally"],
  "Customer Support": ["customer support", "customer service"],
  "Data Entry": ["data entry"], "Virtual Assistant": ["virtual assistant"],
  "Web Scraping": ["web scraping", "scraping"], "API Integration": ["api integration"],
  WebSockets: ["websockets", "websocket", "socket.io"], "Payment Integration": ["stripe", "payment gateway"],
  "Authentication": ["jwt", "oauth", "authentication"], "Responsive Design": ["responsive design"],
  Accessibility: ["accessibility", "wcag"], "Performance Optimization": ["performance optimization"],
  "A/B Testing": ["a/b testing"], "ETL": ["etl"], "Data Warehousing": ["data warehouse", "data warehousing"],
  "Big Data": ["big data", "hadoop", "spark"], "Statistics": ["statistics", "statistical analysis"],
  "R": ["r programming", "rstudio"], MATLAB: ["matlab"], "Power Automate": ["power automate"],
  Salesforce: ["salesforce"], HubSpot: ["hubspot"], "SAP": ["sap erp", "sap"],
  "Network Security": ["network security"], "Penetration Testing": ["penetration testing", "pentesting"],
  "Ethical Hacking": ["ethical hacking"], "SIEM": ["siem"], "Firewalls": ["firewall", "firewalls"],
  "IoT": ["iot", "internet of things"], Arduino: ["arduino"], "Raspberry Pi": ["raspberry pi"],
  "Embedded Systems": ["embedded systems", "embedded c"], AutoCAD: ["autocad"],
  "3D Modeling": ["3d modeling", "blender"], Unity: ["unity", "unity3d"],
  "Unreal Engine": ["unreal engine"], "Game Development": ["game development"],
});
delete SKILL_ALIASES.GraphQL2;
Object.assign(RELATED, {
  Vue: ["React", "JavaScript"], Angular: ["TypeScript", "React"],
  NestJS: ["Node.js", "Express", "TypeScript"], Prisma: ["PostgreSQL", "Node.js"],
  Cypress: ["Playwright", "Selenium", "Testing"], Playwright: ["Cypress", "Selenium"],
  Terraform: ["AWS", "Docker"], Jenkins: ["CI/CD", "GitHub Actions"],
  "GitHub Actions": ["CI/CD", "Jenkins"], Supabase: ["PostgreSQL", "Firebase"],
  Selenium: ["Cypress", "Automation Testing"], Kafka: ["RabbitMQ", "Microservices"],
});

/**
 * Skill depth: how strongly a resume evidences each skill.
 * Mentions + presence in experience/projects sections => Strong/Working/Basic.
 */
function computeSkillDepth(text = "") {
  const lower = ` ${String(text).toLowerCase()} `;
  const sectionStart = lower.search(/\b(experience|projects|work history|employment)\b/);
  const depth = {};
  for (const skill of extractSkills(text)) {
    let mentions = 0;
    let inSection = false;
    for (const alias of SKILL_ALIASES[skill]) {
      const needle = alias.toLowerCase();
      let idx = lower.indexOf(needle);
      while (idx !== -1) {
        mentions += 1;
        if (sectionStart !== -1 && idx > sectionStart) inSection = true;
        idx = lower.indexOf(needle, idx + needle.length);
      }
    }
    const level = mentions >= 3 || (inSection && mentions >= 2) ? "Strong"
      : mentions >= 2 || inSection ? "Working" : "Basic";
    depth[skill] = { mentions, inExperience: inSection, level,
      factor: level === "Strong" ? 1 : level === "Working" ? 0.9 : 0.8 };
  }
  return depth;
}
Object.assign(api, { computeSkillDepth });
