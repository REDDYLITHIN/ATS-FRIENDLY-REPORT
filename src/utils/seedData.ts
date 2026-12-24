import type {
  AnalysisCheckItem,
  AnalysisSuggestionItem,
  GrammarIssueItem,
  ParsedResumeData,
} from '../db/schema.ts';

export const APPLICATION_STATUSES = [
  'Draft',
  'Ready for Review',
  'Submitted',
  'Assessment',
  'Interview',
  'Rejected',
  'Offer',
] as const;

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const INDIA_LOCATIONS_REGEX =
  /\b(india|bengaluru|bangalore|hyderabad|pune|chennai|mumbai|navi mumbai|thane|delhi|new delhi|delhi ncr|ncr|gurugram|gurgaon|noida|greater noida|kolkata|ahmedabad|kochi|cochin|thiruvananthapuram|trivandrum|coimbatore|jaipur|chandigarh|indore|nagpur|surat|vadodara|bhubaneswar|visakhapatnam|vizag|mysuru|mysore|lucknow|bhopal|patna|guwahati|mangaluru|mangalore|mohali|faridabad|ghaziabad|karnataka|telangana|maharashtra|tamil nadu|kerala|gujarat|haryana|uttar pradesh|west bengal|rajasthan|madhya pradesh|odisha|andhra pradesh)\b/i;

export function isIndiaLocation(location: string): boolean {
  const clean = location.trim();
  if (!clean) return false;
  return INDIA_LOCATIONS_REGEX.test(clean);
}

export const EMPTY_RESUME_DATA: ParsedResumeData = {
  fullName: '',
  headline: '',
  email: '',
  phone: '',
  location: '',
  linkedin: '',
  portfolio: '',
  summary: '',
  skills: [],
  experience: [],
  education: [],
  projects: [],
};

export const EMPTY_ANALYSIS_REPORT = {
  score: 0,
  summaryVerdict: '',
  checks: [] as AnalysisCheckItem[],
  grammarIssues: [] as GrammarIssueItem[],
  missingSections: [] as string[],
  formattingConcerns: [] as string[],
  suggestions: [] as AnalysisSuggestionItem[],
};

export const SAMPLE_CANDIDATE_RESUME: ParsedResumeData = {
  fullName: 'Priya Nair',
  headline: 'Full Stack Software Engineer',
  email: 'priya.nair@example.dev',
  phone: '+91 98450 21490',
  location: 'Bengaluru, India',
  linkedin: 'linkedin.com/in/priyanair-dev',
  portfolio: 'github.com/priyanair-eng',
  summary:
    'Full stack software engineer with 4 years of experience building web applications using React, TypeScript, Node.js, and PostgreSQL. Focused on clean API design, reliable deployment workflows, and accessible user interfaces.',
  skills: [
    'TypeScript',
    'JavaScript',
    'React',
    'Next.js',
    'Node.js',
    'Express',
    'Python',
    'FastAPI',
    'PostgreSQL',
    'Redis',
    'Docker',
    'Git',
    'REST APIs',
    'Tailwind CSS',
  ],
  experience: [
    {
      role: 'Software Engineer',
      company: 'FinLedger Systems',
      location: 'Bengaluru',
      dates: '2023 – Present',
      bullets: [
        'Built customer reconciliation dashboards in React and TypeScript serving 14,000+ monthly finance users.',
        'Optimized PostgreSQL billing queries and added Redis caching, reducing p95 API latency by 42%.',
      ],
    },
  ],
  education: [
    {
      degree: 'B.Tech in Computer Science and Engineering',
      institution: 'National Institute of Technology Surathkal',
      year: '2021',
      details: 'CGPA 8.6 / 10',
    },
  ],
  projects: [],
};

export const SAMPLE_SEED_JOBS = [
  {
    source: 'Greenhouse Partner Feed',
    externalJobId: 'in-northstar-blr-2026',
    title: 'Senior Full Stack Engineer (Payments Platform)',
    company: 'Northstar Payments India',
    location: 'Bengaluru, India',
    workType: 'Hybrid',
    experienceLevel: 'Mid-Senior',
    minYears: 3,
    salaryRange: '₹28L – ₹38L / yr',
    description:
      'Design and operate reliable merchant dashboards and UPI settlement APIs across India. Work with React, TypeScript, Node.js, PostgreSQL, Redis, Docker, and Kubernetes while collaborating with product and security teams.',
    requiredSkills: ['TypeScript', 'React', 'Node.js', 'PostgreSQL', 'Redis', 'REST APIs', 'Docker'],
    preferredSkills: ['Kubernetes', 'Kafka', 'Playwright', 'AWS', 'CI/CD'],
    jobUrl: 'https://boards.greenhouse.io/northstarpayments-in/jobs/104829',
    submissionChannel: 'authorized_api',
  },
  {
    source: 'Lever Partner Feed',
    externalJobId: 'in-verve-remote-2026',
    title: 'AI Application Engineer (Full Stack)',
    company: 'Verve Intelligence',
    location: 'Remote (India)',
    workType: 'Remote',
    experienceLevel: 'Mid-level',
    minYears: 2,
    salaryRange: '₹24L – ₹34L / yr',
    description:
      'Build grounded document intelligence workflows combining Python, FastAPI, PostgreSQL with pgvector embeddings, and responsive React + TypeScript interfaces for Indian enterprise customers.',
    requiredSkills: ['Python', 'FastAPI', 'TypeScript', 'React', 'PostgreSQL', 'pgvector', 'LLM'],
    preferredSkills: ['Embeddings', 'RAG', 'Docker', 'AWS', 'Tailwind CSS'],
    jobUrl: 'https://jobs.lever.co/verve-intelligence/ai-application-engineer-india',
    submissionChannel: 'authorized_api',
  },
  {
    source: 'Company Career Portal',
    externalJobId: 'in-atlas-hyd-2026',
    title: 'Backend Engineer — Core Infrastructure',
    company: 'Atlas Cloudworks',
    location: 'Hyderabad, India',
    workType: 'Hybrid',
    experienceLevel: 'Mid-level',
    minYears: 3,
    salaryRange: '₹22L – ₹30L / yr',
    description:
      'Scale low-latency API gateways, job queues, and multi-tenant PostgreSQL schemas from our Hyderabad engineering hub. Experience with Node.js or Go, Redis, Kubernetes, Terraform, and AWS valued.',
    requiredSkills: ['PostgreSQL', 'Redis', 'Node.js', 'Docker', 'Kubernetes', 'AWS', 'Terraform'],
    preferredSkills: ['Go', 'System Design', 'Kafka', 'CI/CD'],
    jobUrl: 'https://careers.atlascloudworks.in/roles/backend-core-infra',
    submissionChannel: 'assisted_portal',
  },
  {
    source: 'Company Career Portal',
    externalJobId: 'in-kestrel-che-2026',
    title: 'Frontend Engineer — Design Systems',
    company: 'Kestrel Analytics',
    location: 'Chennai, India',
    workType: 'Hybrid',
    experienceLevel: 'Mid-level',
    minYears: 2,
    salaryRange: '₹18L – ₹26L / yr',
    description:
      'Own our accessible component library and analytics workspace using React, Next.js, TypeScript, and Tailwind CSS. Collaborate with designers in Figma and enforce visual quality with Playwright tests.',
    requiredSkills: ['React', 'Next.js', 'TypeScript', 'Tailwind CSS', 'HTML', 'CSS'],
    preferredSkills: ['Playwright', 'Figma', 'Jest', 'GraphQL'],
    jobUrl: 'https://careers.kestrel.in/jobs/frontend-design-systems',
    submissionChannel: 'assisted_portal',
  },
  {
    source: 'Greenhouse Partner Feed',
    externalJobId: 'in-meridian-pun-2026',
    title: 'Platform Engineer — Data Workflows',
    company: 'Meridian HealthTech',
    location: 'Pune, India',
    workType: 'Hybrid',
    experienceLevel: 'Senior',
    minYears: 4,
    salaryRange: '₹26L – ₹36L / yr',
    description:
      'Develop ingestion services and clinician reporting APIs using Python, FastAPI, PostgreSQL, Airflow, and AWS. Strong familiarity with healthcare data privacy, Docker, and automated testing required.',
    requiredSkills: ['Python', 'FastAPI', 'PostgreSQL', 'Docker', 'AWS', 'Airflow', 'SQL'],
    preferredSkills: ['Redis', 'Kubernetes', 'Terraform', 'CI/CD'],
    jobUrl: 'https://boards.greenhouse.io/meridianhealthtech-in/jobs/559102',
    submissionChannel: 'authorized_api',
  },
  {
    source: 'Lever Partner Feed',
    externalJobId: 'in-deccan-ggn-2026',
    title: 'Product Engineer (Full Stack)',
    company: 'Deccan Commerce',
    location: 'Gurugram, India',
    workType: 'Hybrid',
    experienceLevel: 'Mid-level',
    minYears: 2,
    salaryRange: '₹20L – ₹28L / yr',
    description:
      'Ship merchant analytics and GST billing tools with React, TypeScript, Node.js, Express, and PostgreSQL. Own features end to end from database design through frontend polish and integration tests.',
    requiredSkills: ['React', 'TypeScript', 'Node.js', 'Express', 'PostgreSQL', 'REST APIs', 'Git'],
    preferredSkills: ['Next.js', 'Redis', 'Docker', 'Tailwind CSS'],
    jobUrl: 'https://jobs.lever.co/deccan-commerce/product-engineer-gurugram',
    submissionChannel: 'authorized_api',
  },
  {
    source: 'Company Career Portal',
    externalJobId: 'in-coastal-mum-2026',
    title: 'Software Engineer — Risk & Compliance APIs',
    company: 'Indus FinCore',
    location: 'Mumbai, India',
    workType: 'Onsite',
    experienceLevel: 'Mid-level',
    minYears: 3,
    salaryRange: '₹25L – ₹35L / yr',
    description:
      'Build real-time transaction monitoring and audit reporting APIs in Mumbai using Java or Node.js, PostgreSQL, Kafka, and Docker. Knowledge of Indian banking workflows and REST security best practices preferred.',
    requiredSkills: ['Node.js', 'PostgreSQL', 'REST APIs', 'Docker', 'SQL', 'Kafka'],
    preferredSkills: ['Java', 'Redis', 'AWS', 'System Design'],
    jobUrl: 'https://careers.indusfincore.in/jobs/risk-compliance-api-mumbai',
    submissionChannel: 'assisted_portal',
  },
  {
    source: 'Greenhouse Partner Feed',
    externalJobId: 'in-noida-sde-2026',
    title: 'Junior Software Developer (MERN / TypeScript)',
    company: 'Sahyadri Labs',
    location: 'Noida, India',
    workType: 'Hybrid',
    experienceLevel: 'Entry',
    minYears: 0,
    salaryRange: '₹8L – ₹14L / yr',
    description:
      'Join our product engineering team in Noida to build responsive web modules using React, TypeScript, Node.js, Express, and PostgreSQL. Ideal for recent Computer Science graduates with strong project fundamentals.',
    requiredSkills: ['JavaScript', 'TypeScript', 'React', 'Node.js', 'Express', 'SQL', 'Git'],
    preferredSkills: ['PostgreSQL', 'Tailwind CSS', 'REST APIs', 'Docker'],
    jobUrl: 'https://boards.greenhouse.io/sahyadrilabs/jobs/jr-sde-noida',
    submissionChannel: 'authorized_api',
  },
];
