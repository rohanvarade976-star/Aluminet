/**
 * AlumiNet demo seed.
 *
 *   node scripts/seed.js            wipe the database and refill it with the demo dataset (run from server/)
 *   node scripts/seed.js --force    same, but allowed when NODE_ENV=production
 *
 * Every seeded user has isDemo: true (the email service never mails them) and the
 * password "demo123". Dates are relative to the moment the seed runs.
 */
require('../src/config/env'); // loads server/.env (the seed only needs MONGODB_URI, so no full validation)
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

// ── Safety ───────────────────────────────────────────────────────
if (process.env.NODE_ENV === 'production' && !process.argv.includes('--force')) {
  console.error('❌ Refusing to run: NODE_ENV=production wipes the live database. Pass --force if you really mean it.');
  process.exit(1);
}

const User = require('../src/modules/users/users.model');
const VerificationRequest = require('../src/modules/verification/verification.model');
const MentorSession = require('../src/modules/mentorship/mentorship.model');
const JobPosting = require('../src/modules/jobs/jobs.model');
const Event = require('../src/modules/events/events.model');
const ForumPost = require('../src/modules/forum/forum.model');
const Message = require('../src/modules/chat/chat.model');
const StudyGroup = require('../src/modules/study-groups/studyGroups.model');
const Notification = require('../src/modules/notifications/notifications.model');
const Achievement = require('../src/modules/achievements/achievements.model');
const FraudLog = require('../src/modules/admin/admin.model');
const ResumeAnalysis = require('../src/modules/ai/ai.model');

const PASSWORD = 'demo123';
const DAY = 86400000;
const daysFromNow = (n, hour) => {
  const d = new Date(Date.now() + n * DAY);
  if (hour !== undefined) d.setHours(hour, 0, 0, 0);
  return d;
};
const hoursAfter = (date, h) => new Date(date.getTime() + h * 3600000);
const meet = (() => {
  let i = 0;
  const codes = ['qkx-mnbt-rvd', 'hfa-zlpw-ycs', 'jwe-oxqa-tgn', 'bdv-ketr-umi', 'nsc-yhlp-fza', 'rgo-wuxd-kbj', 'pzm-ctay-evq', 'lti-gnso-dhw'];
  return () => `https://meet.google.com/${codes[i++ % codes.length]}`;
})();
// DiceBear "personas": a neutral, professional style. The mouth and eyes are limited to calm or friendly options
// (no frown, surprise, pacifier or sleeping eyes), with a soft solid background. The same seed always gives the same face.
const AVATAR_STYLE = 'mouth=smile,bigSmile,smirk&eyes=open,happy&backgroundType=solid&backgroundColor=b6e3f4,c0aede,d1d4f9,ffd5dc,ffdfbf';
const avatarUrl = (first, roll) => `https://api.dicebear.com/9.x/personas/svg?seed=${encodeURIComponent(`${first}${roll}`)}&${AVATAR_STYLE}`;

// ── People ───────────────────────────────────────────────────────
// [name, admissionYear, department, company, role, location, skills, interests, bio, status]
const CE = 'Computer Engineering', IT = 'Information Technology', ENTC = 'Electronics & Telecommunication',
  ME = 'Mechanical Engineering', AIDS = 'Artificial Intelligence & Data Science', CIVIL = 'Civil Engineering';

const ALUMNI = [
  // Priya's AI matches (5): each shares enough skills and interests to score above 70
  ['Rahul Mehta', 2015, CE, 'Google', 'Senior Software Engineer', 'Bangalore, India',
    ['Python', 'Go', 'Kubernetes', 'Machine Learning', 'System Design'], ['AI', 'Cloud', 'Web Development', 'Open Source'],
    'Senior Software Engineer at Google working on large-scale backend and ML infrastructure. Happy to help with interview prep, system design and early-career planning.'],
  ['Sneha Desai', 2016, CE, 'Amazon', 'Machine Learning Engineer', 'Hyderabad, India',
    ['Python', 'Machine Learning', 'System Design', 'AWS', 'Deep Learning'], ['AI', 'Cloud', 'Web Development', 'E-commerce'],
    'ML Engineer at Amazon building recommendation systems used by millions of shoppers. I enjoy mentoring students on their first ML projects.'],
  ['Amit Verma', 2011, CE, 'Uber', 'Staff Engineer', 'Bangalore, India',
    ['Go', 'Python', 'System Design', 'Microservices', 'Docker'], ['Cloud', 'AI', 'Web Development', 'Distributed Systems'],
    'Staff Engineer working on Go microservices that power ride dispatch. Always up for a chat about distributed systems and growing as an engineer.'],
  ['Karan Khanna', 2017, CE, 'Adobe', 'Frontend Engineer', 'Noida, India',
    ['React', 'JavaScript', 'TypeScript', 'Python', 'System Design'], ['Web Development', 'AI', 'Cloud', 'Open Source'],
    'Frontend engineer at Adobe, obsessed with web performance and accessibility. I review portfolios and mock-interview for frontend roles.'],
  ['Maya Kulkarni', 2013, IT, 'Amazon Web Services', 'Cloud Architect', 'Seattle, USA',
    ['AWS', 'Terraform', 'Cloud Architecture', 'Python', 'Go', 'System Design'], ['Cloud', 'DevOps', 'AI', 'Web Development'],
    'Cloud Architect at AWS designing scalable, cost-aware infrastructure for enterprise customers. Alumna who moved abroad and happy to talk about it.'],
  // Other approved alumni
  ['Anjali Patel', 2014, IT, 'Microsoft', 'Product Manager', 'Hyderabad, India',
    ['Product Management', 'Agile', 'Data Analysis', 'UX Design', 'SQL'], ['Product', 'Startups', 'Design'],
    'Product Manager at Microsoft helping teams ship features that matter. I coach engineers who want to move into product.'],
  ['Vikram Singh', 2012, ENTC, 'Finlytics', 'Founder & CEO', 'Mumbai, India',
    ['Entrepreneurship', 'Finance', 'Leadership', 'Fundraising', 'Python'], ['Fintech', 'Startups', 'Leadership'],
    'Founder of a fintech startup that serves small merchants. Love mentoring students about entrepreneurship and first-time fundraising.'],
  ['Ritu Rani', 2013, IT, 'Cisco', 'Security Analyst', 'Bangalore, India',
    ['Networking', 'Security', 'Linux', 'Python', 'Ethical Hacking'], ['Cybersecurity', 'Cloud', 'Networking'],
    'Security analyst protecting enterprise networks. I help students start in cybersecurity, from CTFs to certifications.'],
  ['David D\'Souza', 2010, ME, 'Bosch', 'Robotics Engineer', 'Pune, India',
    ['C++', 'Robotics', 'CAD', 'ROS', 'Python'], ['Robotics', 'Automation', 'IoT'],
    'Robotics engineer building automation for manufacturing lines. Mechanical students curious about software are welcome.'],
  ['Pooja Iyer', 2018, AIDS, 'Fractal Analytics', 'Data Scientist', 'Mumbai, India',
    ['Python', 'Machine Learning', 'NLP', 'PyTorch', 'SQL'], ['AI', 'Data Science', 'Research'],
    'Data Scientist working on NLP for customer analytics. Passionate about making ML understandable.'],
  ['Tariq Khan', 2009, ENTC, 'Intel', 'Hardware Engineer', 'Bangalore, India',
    ['Verilog', 'VHDL', 'C', 'Hardware Design', 'Embedded Systems'], ['IoT', 'Processors', 'VLSI'],
    'Hardware engineer working on next-generation processor verification. Ask me about VLSI careers and higher studies.'],
  ['Simran Kaur', 2019, CE, 'Flipkart', 'Software Engineer II', 'Bangalore, India',
    ['React', 'Node.js', 'JavaScript', 'MongoDB', 'Express'], ['Web Development', 'Startups', 'E-commerce'],
    'Full-stack developer at Flipkart who loves React and Node.js. Recent graduate, so I remember the placement grind well.'],
  ['Rohan Das', 2017, CE, 'Apple', 'iOS Engineer', 'Cupertino, USA',
    ['Swift', 'iOS', 'Objective-C', 'UI/UX'], ['Mobile Apps', 'Design', 'Accessibility'],
    'iOS engineer building polished mobile experiences. Happy to review app portfolios.'],
  ['Neha Joshi', 2014, CE, 'Goldman Sachs', 'Vice President, Engineering', 'Bangalore, India',
    ['Java', 'Spring Boot', 'SQL', 'Microservices', 'System Design'], ['Fintech', 'Cloud', 'Leadership'],
    'Engineering lead in investment banking technology. I mentor students interested in fintech and backend engineering.'],
  ['Arjun Nair', 2012, ME, 'Tata Motors', 'Senior Design Engineer', 'Pune, India',
    ['CATIA', 'CAD', 'Vehicle Dynamics', 'MATLAB', 'EV Design'], ['Electric Vehicles', 'Automation', 'Design'],
    'Design engineer working on electric passenger vehicles. Mechanical students welcome for career and GATE advice.'],
  ['Divya Rao', 2016, CE, 'Zoho', 'Software Developer', 'Chennai, India',
    ['Java', 'JavaScript', 'SQL', 'Data Structures', 'Algorithms'], ['Product', 'Web Development', 'Startups'],
    'Developer at Zoho building SaaS products end to end. Strong believer in fundamentals and clean code.'],
  ['Siddharth Kulkarni', 2011, CIVIL, 'Larsen & Toubro', 'Project Manager', 'Mumbai, India',
    ['Project Management', 'AutoCAD', 'Structural Analysis', 'Primavera', 'Estimation'], ['Infrastructure', 'Leadership', 'Smart Cities'],
    'Project manager on metro and highway projects. Civil students can ask me about site life and GATE versus placements.'],
  ['Isha Bansal', 2015, AIDS, 'Razorpay', 'Senior Data Engineer', 'Bangalore, India',
    ['Python', 'SQL', 'Spark', 'Airflow', 'AWS'], ['Data Science', 'Fintech', 'Cloud'],
    'Data engineer building payment analytics pipelines. I enjoy explaining how data teams really work.'],
  ['Manish Gupta', 2008, CE, 'Infosys', 'Principal Architect', 'Pune, India',
    ['Java', 'Azure', 'Cloud Architecture', 'Microservices', 'Leadership'], ['Cloud', 'Leadership', 'Mentoring'],
    'Principal architect with 14 years in enterprise software. I help students understand service-company careers and growth paths.'],
  ['Aditi Deshmukh', 2013, IT, 'Persistent Systems', 'Engineering Manager', 'Pune, India',
    ['Java', 'Agile', 'Leadership', 'Scrum', 'Testing'], ['Leadership', 'Mentoring', 'Product'],
    'Engineering manager leading a 20-person team. Ask me about moving from developer to manager.'],
  ['Nikhil Joshi', 2016, ENTC, 'Siemens', 'Embedded Software Engineer', 'Pune, India',
    ['Embedded C', 'RTOS', 'IoT', 'MATLAB', 'Python'], ['IoT', 'Automation', 'Robotics'],
    'Embedded engineer on industrial automation controllers. Happy to guide ENTC students on embedded careers.'],
  ['Shruti Menon', 2014, IT, 'Deloitte', 'Cybersecurity Consultant', 'Gurugram, India',
    ['Security', 'Risk Assessment', 'Networking', 'Compliance', 'Linux'], ['Cybersecurity', 'Consulting', 'Cloud'],
    'Cybersecurity consultant helping clients meet compliance standards. Ask me about consulting versus product roles.'],
  // Pending alumni (awaiting admin review)
  ['Gaurav Pawar', 2019, CE, 'Tata Consultancy Services', 'Systems Engineer', 'Pune, India',
    ['Java', 'SQL', 'Spring Boot', 'Testing'], ['Web Development', 'Cloud'],
    'Systems engineer at TCS, recently graduated and keen to give back to MIT-AOE.', 'pending'],
  ['Kavya Reddy', 2019, IT, 'Wipro', 'Associate Consultant', 'Hyderabad, India',
    ['Python', 'SQL', 'Power BI', 'Data Analysis'], ['Data Science', 'Product'],
    'Associate consultant working on analytics projects. Looking to mentor juniors.', 'pending'],
  ['Harsh Trivedi', 2018, ME, 'Mahindra & Mahindra', 'Manufacturing Engineer', 'Nashik, India',
    ['Lean Manufacturing', 'CAD', 'Six Sigma', 'SolidWorks'], ['Automation', 'Electric Vehicles'],
    'Manufacturing engineer at M&M. Interested in guiding mechanical students.', 'pending'],
];

const STUDENTS = [
  ['Priya Sharma', 2022, CE, ['Python', 'Go', 'Machine Learning', 'System Design', 'React'], ['AI', 'Cloud', 'Web Development'],
    'Final-year Computer Engineering student passionate about AI/ML and distributed systems. Looking for an SDE internship and a mentor in backend engineering.'],
  ['Aarav Kulkarni', 2022, CE, ['Java', 'Python', 'Data Structures', 'SQL'], ['Backend', 'Cloud', 'Open Source'],
    'Final-year student preparing for product-company placements.'],
  ['Neha Kapoor', 2022, IT, ['Java', 'Python', 'Linux', 'Networking'], ['Cybersecurity', 'Cloud', 'DevOps'],
    'Interested in cybersecurity and cloud computing. Active in the college CTF team.'],
  ['Ananya Joshi', 2023, IT, ['React', 'JavaScript', 'CSS', 'Figma'], ['Web Development', 'Design', 'Startups'],
    'Frontend enthusiast who loves turning designs into polished interfaces.'],
  ['Rohit Pawar', 2023, CE, ['Go', 'Docker', 'SQL', 'Linux'], ['Backend', 'Cloud', 'Distributed Systems'],
    'Learning backend engineering and containers. Building a URL shortener in Go.'],
  ['Yash Deshpande', 2023, AIDS, ['Python', 'Pandas', 'Machine Learning', 'SQL'], ['AI', 'Data Science', 'Research'],
    'Data science student working on a Kaggle-style project portfolio.'],
  ['Siddhi Patil', 2024, CE, ['C++', 'Python', 'Data Structures', 'Algorithms'], ['Competitive Programming', 'AI', 'Open Source'],
    'Second-year student who enjoys competitive programming.'],
  ['Meera Nair', 2024, ENTC, ['C', 'Embedded Systems', 'Arduino', 'Python'], ['IoT', 'Robotics', 'Automation'],
    'Building small IoT projects with sensors and microcontrollers.'],
  ['Karthik Iyer', 2024, ME, ['CAD', 'SolidWorks', 'MATLAB', 'Python'], ['Robotics', 'Electric Vehicles', 'Automation'],
    'Mechanical student in the college Formula Student team.'],
  ['Tanvi Bhosale', 2025, CE, ['Python', 'HTML', 'CSS', 'JavaScript'], ['Web Development', 'Startups', 'Design'],
    'First-year student exploring web development.'],
  ['Aditya Rane', 2025, IT, ['Java', 'SQL', 'Python', 'Git'], ['Cloud', 'Backend', 'Open Source'],
    'First-year student learning the basics and looking for guidance.'],
  ['Zoya Sheikh', 2023, CE, ['Python', 'Flask', 'SQL'], ['AI', 'Web Development'],
    'Third-year student awaiting account verification.', 'pending'],
  ['Omkar Jadhav', 2024, IT, ['Java', 'Python', 'Networking'], ['Cybersecurity', 'Cloud'],
    'Second-year student awaiting account verification.', 'pending'],
];

// ── Seed ─────────────────────────────────────────────────────────
const seed = async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('✅ Connected to MongoDB');

  // SystemState (fraud-decay bookkeeping) is server state, not demo data, so it is kept
  const wiped = [User, VerificationRequest, MentorSession, JobPosting, Event, ForumPost, Message,
    StudyGroup, Notification, Achievement, FraudLog, ResumeAnalysis];
  await Promise.all(wiped.map((M) => M.deleteMany({})));
  console.log('🗑️  Cleared existing data');

  // Hash once; insertMany skips the pre-save hook, so every user gets this same hash
  const passwordHash = await bcrypt.hash(PASSWORD, 12);

  // ── Users ──
  let roll = 9001;
  const userDocs = [];
  const byName = {};
  const add = (doc) => { const d = { _id: new mongoose.Types.ObjectId(), isDemo: true, password: passwordHash, ...doc }; if (!d.avatar) d.avatar = avatarUrl(d.name.split(' ')[0], d.email.split('@')[0]); userDocs.push(d); byName[d.name] = d; return d; };

  add({ name: 'Aluminet Admin', email: 'aluminet.admin@mitaoe.ac.in', role: 'admin', avatar: avatarUrl('Admin', '0001'), isVerified: true,
    verificationStatus: 'approved', department: CE, bio: 'Platform administrator for AlumiNet.', skills: ['Administration'], location: 'Pune, India',
    lastLogin: daysFromNow(0), loginCount: 64, createdAt: daysFromNow(-170) });
  add({ name: 'Aluminet Moderator', email: 'aluminet.moderator@mitaoe.ac.in', role: 'admin', avatar: avatarUrl('Moderator', '0002'), isVerified: true,
    verificationStatus: 'approved', department: IT, bio: 'Community moderator for AlumiNet.', skills: ['Moderation'], location: 'Pune, India',
    lastLogin: daysFromNow(-1), loginCount: 31, createdAt: daysFromNow(-168) });

  const emailFor = (year, r) => `${year}0104${r}@mitaoe.ac.in`;
  const common = (name, year, status) => {
    const r = roll++;
    const approved = status !== 'pending';
    return {
      name, email: emailFor(year, r), avatar: avatarUrl(name.split(' ')[0], r),
      isVerified: true, verificationStatus: approved ? 'approved' : 'pending',
      lastLogin: daysFromNow(-Math.floor(Math.random() * 9)), loginCount: 3 + Math.floor(Math.random() * 40),
      createdAt: daysFromNow(-(10 + ((r * 37) % 165))),
    };
  };

  ALUMNI.forEach(([name, year, department, currentCompany, currentRole, location, skills, interests, bio, status]) => {
    const first = name.split(' ')[0].toLowerCase().replace(/[^a-z]/g, '');
    add({
      ...common(name, year, status), role: 'alumni', department, graduationYear: year + 4,
      currentCompany, currentRole, location, skills, interests, bio,
      linkedIn: `https://linkedin.com/in/${first}-${name.split(' ').pop().toLowerCase().replace(/[^a-z]/g, '')}`,
      github: ['Software', 'Engineer', 'Developer', 'Scientist', 'Architect'].some((k) => currentRole.includes(k))
        ? `https://github.com/${first}${name.split(' ').pop().toLowerCase().replace(/[^a-z]/g, '')}` : '',
    });
  });
  STUDENTS.forEach(([name, year, department, skills, interests, bio, status]) => {
    add({ ...common(name, year, status), role: 'student', department, graduationYear: year + 4, skills, interests, bio, location: 'Pune, India',
      github: name === 'Priya Sharma' ? 'https://github.com/priyasharma-dev' : '' });
  });
  // Priya is the main demo student
  Object.assign(byName['Priya Sharma'], { loginCount: 58, lastLogin: daysFromNow(0), linkedIn: 'https://linkedin.com/in/priya-sharma-mitaoe' });

  const U = (name) => { if (!byName[name]) throw new Error(`Unknown user ${name}`); return byName[name]._id; };
  const priya = U('Priya Sharma'), rahul = U('Rahul Mehta'), admin = U('Aluminet Admin');

  // ── Mentor sessions ──
  // [mentor, mentee, title, description, status, days from now, hour, rating, feedback, notes]
  const SESSIONS = [
    // Priya
    ['Rahul Mehta', 'Priya Sharma', 'System design interview prep', 'Walk through a ride-sharing design and how to structure the interview.', 'confirmed', 1, 18, null, '', 'Bring questions on sharding and caching.'],
    ['Amit Verma', 'Priya Sharma', 'Breaking into distributed systems', 'Which fundamentals and projects matter for backend roles?', 'pending', 4, 17],
    ['Rahul Mehta', 'Priya Sharma', 'Resume review for SDE internships', 'Line-by-line resume feedback before applications open.', 'completed', -21, 19, 5,
      'Rahul rewrote my project bullets around impact and gave me a clear plan for the Google STEP application. Very actionable.', 'Reviewed resume; follow up on Go side project.'],
    ['Sneha Desai', 'Priya Sharma', 'Getting started with ML research projects', 'How to pick a problem and structure an ML project for my portfolio.', 'completed', -45, 18, 4,
      'Great overview of recommendation systems and how to evaluate models. I would have liked more time for questions.', 'Suggested the MovieLens project and the Kaggle RecSys course.'],
    // Rahul's pending requests from other students
    ['Rahul Mehta', 'Aarav Kulkarni', 'Cracking product-company interviews', 'Mock DSA round and feedback.', 'pending', 3, 18],
    ['Rahul Mehta', 'Rohit Pawar', 'Go backend career advice', 'Is Go a good bet for a first backend job?', 'pending', 5, 19],
    // Rahul, others
    ['Rahul Mehta', 'Ananya Joshi', 'Working with backend teams as a frontend dev', 'Understanding APIs and system boundaries.', 'completed', -30, 17, 5, 'Clear, patient and very practical.', ''],
    ['Rahul Mehta', 'Siddhi Patil', 'Open source for beginners', 'Finding a first issue and landing a PR.', 'confirmed', 3, 16],
    ['Rahul Mehta', 'Yash Deshpande', 'Moving from data science to ML engineering', 'Skills gap discussion.', 'cancelled', -10, 18],
    // Sneha
    ['Sneha Desai', 'Aarav Kulkarni', 'ML basics for software engineers', 'Where to start with ML without a maths degree.', 'completed', -14, 18, 5, 'Sneha made a huge topic feel approachable.', ''],
    ['Sneha Desai', 'Yash Deshpande', 'Building a data science portfolio', 'Which projects hiring managers actually read.', 'confirmed', 6, 17],
    ['Sneha Desai', 'Neha Kapoor', 'Using AWS as a student', 'Free-tier projects that show cloud skills.', 'pending', 5, 16],
    // Amit
    ['Amit Verma', 'Rohit Pawar', 'Microservices in Go', 'Review my URL shortener architecture.', 'completed', -20, 19, 4, 'Great review. Pointed out concurrency issues I had missed.', ''],
    ['Amit Verma', 'Tanvi Bhosale', 'First year: what should I focus on?', 'Building the right habits early.', 'confirmed', 2, 17],
    // Karan
    ['Karan Khanna', 'Ananya Joshi', 'Frontend portfolio review', 'Feedback on projects and performance.', 'completed', -9, 18, 5, 'Detailed notes on Lighthouse scores and accessibility.', ''],
    ['Karan Khanna', 'Siddhi Patil', 'Is frontend right for me?', 'Exploring different engineering tracks.', 'pending', 7, 17],
    // Maya
    ['Maya Kulkarni', 'Aarav Kulkarni', 'Planning a career abroad', 'Masters versus direct jobs, visas, expectations.', 'completed', -33, 20, 4, 'Honest and balanced advice.', ''],
    ['Maya Kulkarni', 'Aditya Rane', 'Intro to cloud computing', 'Core concepts and getting certified.', 'confirmed', 8, 17],
    // Anjali
    ['Anjali Patel', 'Neha Kapoor', 'Product versus engineering careers', 'What PMs actually do day to day.', 'completed', -18, 18, 5, 'Eye-opening.', ''],
    ['Anjali Patel', 'Meera Nair', 'Hardware product management', 'Is PM an option from ENTC?', 'pending', 9, 17],
    // Ritu
    ['Ritu Rani', 'Neha Kapoor', 'Starting in cybersecurity', 'CTFs, certs and a first security role.', 'completed', -26, 19, 4, 'Gave me a clear roadmap.', ''],
    ['Ritu Rani', 'Karthik Iyer', 'Cybersecurity for mechanical students', 'Is it worth switching?', 'cancelled', -5, 18],
    // Vikram
    ['Vikram Singh', 'Rohit Pawar', 'Building a startup in college', 'Finding co-founders and a first customer.', 'completed', -40, 18, 5, 'Vikram was candid about the hard parts. Inspiring.', ''],
    ['Vikram Singh', 'Tanvi Bhosale', 'Startup ideas from campus problems', 'Validating ideas quickly.', 'pending', 10, 17],
    // Others
    ['Isha Bansal', 'Yash Deshpande', 'Data engineering versus data science', 'Which path fits?', 'completed', -12, 19, 4, 'Useful comparison with real examples.', ''],
    ['Manish Gupta', 'Aditya Rane', 'Service versus product companies', 'Understanding the trade-offs.', 'cancelled', -3, 17],
    ['David D\'Souza', 'Karthik Iyer', 'Robotics projects that stand out', 'Building a portfolio for robotics roles.', 'completed', -22, 18, 5, 'Practical ROS project ideas.', ''],
    ['Divya Rao', 'Meera Nair', 'Software roles for ENTC students', 'Switching into software from electronics.', 'confirmed', 4, 17],
  ];
  const sessionDocs = SESSIONS.map(([mentor, mentee, title, description, status, days, hour, rating, feedback, notes]) => {
    const scheduledAt = daysFromNow(days, hour);
    const requestedAt = daysFromNow(Math.min(days, 0) - 4 - ((days * 3) % 4));
    return {
      mentor: U(mentor), mentee: U(mentee), title, description, scheduledAt, duration: 60, status,
      meetLink: status === 'confirmed' || status === 'completed' ? meet() : '',
      notes: notes || '', ...(rating ? { rating } : {}), feedback: feedback || '',
      tags: [], createdAt: requestedAt, updatedAt: status === 'pending' ? requestedAt : hoursAfter(requestedAt, 6),
    };
  });
  const sessions = await MentorSession.insertMany(sessionDocs);
  console.log(`🤝 Created ${sessions.length} mentor sessions`);

  // ── Verification requests (documents left empty on purpose) ──
  const verifs = userDocs.filter((u) => u.role !== 'admin').map((u) => {
    const pending = u.verificationStatus === 'pending';
    const submittedAt = pending ? daysFromNow(-(1 + (u.loginCount % 4))) : hoursAfter(u.createdAt, 5);
    return {
      user: u._id, role: u.role, status: pending ? 'pending' : 'approved', submittedAt,
      ...(pending ? {} : { reviewedBy: admin, reviewNote: 'Documents verified.', reviewedAt: hoursAfter(submittedAt, 20) }),
      createdAt: submittedAt, updatedAt: submittedAt,
    };
  });
  await VerificationRequest.insertMany(verifs);
  console.log(`🪪 Created ${verifs.length} verification requests`);

  // ── Jobs & internships ──
  const JOBS = [
    ['Rahul Mehta', 'Software Engineer, Backend', 'Google', 'Bangalore, India', 'full-time', 'fresher', 'Build and scale backend services that handle billions of requests.', ['B.Tech in CS/IT', 'Strong data structures and algorithms', 'Python, Go or Java'], ['Python', 'Go', 'System Design', 'Distributed Systems'], '₹28-35 LPA', 'https://careers.google.com', '', 25, CE, ['Priya Sharma', 'Aarav Kulkarni', 'Rohit Pawar']],
    ['Rahul Mehta', 'STEP Internship', 'Google', 'Hyderabad, India', 'internship', 'fresher', 'Twelve-week internship for pre-final-year students on a real engineering team.', ['Pre-final year B.Tech', 'Strong problem solving'], ['Python', 'Java', 'Data Structures'], '₹1,00,000/month', 'https://careers.google.com/students', '', 30, CE, ['Priya Sharma', 'Siddhi Patil']],
    ['Sneha Desai', 'Applied Scientist Intern', 'Amazon', 'Bangalore, India', 'internship', 'fresher', 'Work on recommendation models with the Personalization team.', ['Pre-final or final year', 'Machine learning fundamentals'], ['Python', 'Machine Learning', 'Deep Learning'], '₹80,000/month', 'https://amazon.jobs', '', 20, AIDS, ['Priya Sharma', 'Yash Deshpande']],
    ['Amit Verma', 'Backend Engineer, Dispatch', 'Uber', 'Bangalore, India', 'full-time', 'mid', 'Own services that match riders with drivers in real time.', ['3+ years of experience', 'Go or Java', 'Distributed systems'], ['Go', 'Microservices', 'Kafka'], '₹40-55 LPA', 'https://uber.com/careers', '', 35, CE, ['Rohit Pawar']],
    ['Karan Khanna', 'Frontend Engineer', 'Adobe', 'Noida, India', 'full-time', 'junior', 'Build performant web editing experiences used by millions of creators.', ['1-3 years React', 'Web performance mindset'], ['React', 'TypeScript', 'JavaScript'], '₹22-32 LPA', 'https://adobe.com/careers', '', 28, CE, ['Ananya Joshi', 'Tanvi Bhosale']],
    ['Simran Kaur', 'SDE I', 'Flipkart', 'Bangalore, India', 'full-time', 'fresher', 'Campus-referral opening for new graduates on the Supply Chain team.', ['B.Tech 2026 batch', 'Java or Node.js'], ['Node.js', 'React', 'MongoDB'], '₹20-26 LPA', '', 'referrals@flipkart.example.com', 21, CE, ['Aarav Kulkarni', 'Priya Sharma']],
    ['Anjali Patel', 'Product Management Intern', 'Microsoft', 'Hyderabad, India', 'internship', 'fresher', 'Six-month PM internship with a pre-placement offer path.', ['Final year student', 'Analytical thinking', 'Great communication'], ['Product Thinking', 'Data Analysis', 'SQL'], '₹70,000/month', '', 'pm-interns@microsoft.example.com', 18, IT, ['Neha Kapoor', 'Ananya Joshi']],
    ['Vikram Singh', 'Full Stack Developer', 'Finlytics', 'Mumbai / Remote', 'full-time', 'junior', 'Build merchant dashboards and payment reconciliation tools.', ['React and Node.js', 'Interest in fintech'], ['React', 'Node.js', 'MongoDB', 'TypeScript'], '₹10-16 LPA', '', 'careers@finlytics.example.com', 40, CE, ['Rohit Pawar']],
    ['Vikram Singh', 'Growth Intern', 'Finlytics', 'Mumbai', 'internship', 'fresher', 'Help acquire and onboard small merchants.', ['Good communication', 'Curiosity about startups'], ['Communication', 'Excel'], '₹15,000/month', '', 'careers@finlytics.example.com', 14, '', ['Tanvi Bhosale']],
    ['Ritu Rani', 'Security Operations Intern', 'Cisco', 'Bangalore, India', 'internship', 'fresher', 'Join the SOC team to monitor and respond to incidents.', ['Networking basics', 'Linux comfort'], ['Security', 'Linux', 'Networking'], '₹50,000/month', 'https://careers.cisco.com', '', 22, IT, ['Neha Kapoor', 'Omkar Jadhav']],
    ['Isha Bansal', 'Data Engineer', 'Razorpay', 'Bangalore, India', 'full-time', 'junior', 'Build pipelines that power payment analytics.', ['SQL and Python', 'Spark or Airflow a plus'], ['Python', 'SQL', 'Spark', 'Airflow'], '₹18-28 LPA', 'https://razorpay.com/jobs', '', 26, AIDS, ['Yash Deshpande']],
    ['Neha Joshi', 'Technology Analyst', 'Goldman Sachs', 'Bangalore, India', 'full-time', 'fresher', 'Graduate analyst program across engineering divisions.', ['B.Tech 2026', 'Strong DSA', 'Java'], ['Java', 'SQL', 'Algorithms'], '₹24-30 LPA', 'https://goldmansachs.com/careers', '', 32, CE, ['Aarav Kulkarni', 'Siddhi Patil']],
    ['David D\'Souza', 'Robotics Software Intern', 'Bosch', 'Pune, India', 'internship', 'fresher', 'Work on ROS-based navigation for factory robots.', ['C++ or Python', 'Interest in robotics'], ['C++', 'ROS', 'Python'], '₹35,000/month', '', 'robotics-hr@bosch.example.com', 17, ME, ['Karthik Iyer', 'Meera Nair']],
    ['Nikhil Joshi', 'Embedded Firmware Engineer', 'Siemens', 'Pune, India', 'contract', 'junior', 'Six-month contract on industrial controller firmware.', ['Embedded C', 'RTOS basics'], ['Embedded C', 'RTOS', 'IoT'], '₹60,000/month', '', 'firmware@siemens.example.com', 15, ENTC, ['Meera Nair']],
    ['Maya Kulkarni', 'Cloud Support Engineer Associate', 'Amazon Web Services', 'Remote', 'part-time', 'fresher', 'Part-time associate role for final-year students with cloud interest.', ['Linux and networking', 'AWS Cloud Practitioner preferred'], ['AWS', 'Linux', 'Networking'], '₹30,000/month', 'https://aws.amazon.com/careers', '', 23, IT, ['Aditya Rane', 'Priya Sharma']],
  ];
  const jobDocs = JOBS.map(([poster, title, company, location, type, experienceLevel, description, requirements, skills, salary, applyLink, applyEmail, deadlineDays, department, applicants], i) => {
    const createdAt = daysFromNow(-(2 + i * 2));
    return {
      postedBy: U(poster), title, company, location, type, experienceLevel, description, requirements, skills, salary, applyLink, applyEmail,
      deadline: daysFromNow(deadlineDays), department, isActive: true,
      applicants: applicants.map(U),
      saved: i % 3 === 0 ? [priya] : [],
      createdAt, updatedAt: createdAt,
    };
  });
  await JobPosting.insertMany(jobDocs);
  console.log(`💼 Created ${jobDocs.length} job postings`);

  // ── Events ──
  const students = STUDENTS.filter((s) => s[6] !== 'pending').map((s) => U(s[0]));
  const EVENTS = [
    ['Cracking Big Tech Interviews', 'A candid session on how to prepare for DSA, system design and behavioural rounds at top product companies, with live Q&A.', 'webinar', 'Rahul Mehta', ['Rahul Mehta', 'Amit Verma'], 3, 90, ['career', 'interviews', 'bigtech'], 150, students.slice(0, 8), 'upcoming'],
    ['Product Management 101 for Engineers', 'A hands-on workshop on moving from engineering to product: roadmaps, metrics and stakeholder management.', 'workshop', 'Anjali Patel', ['Anjali Patel'], 8, 120, ['product', 'career'], 60, [...students.slice(2, 7), U('Rahul Mehta')], 'upcoming'],
    ['Alumni Networking Night: Pune Chapter', 'Meet alumni across batches over dinner. Open to final-year students and verified alumni.', 'networking', 'Vikram Singh', ['Vikram Singh', 'Aditi Deshmukh'], 14, 180, ['networking', 'alumni'], 120, [priya, rahul, U('Sneha Desai'), U('Aarav Kulkarni'), U('Aditi Deshmukh')], 'upcoming'],
    ['Building ML Systems in Production', 'From notebook to production: monitoring, retraining and serving machine learning models at scale.', 'talk', 'Sneha Desai', ['Sneha Desai', 'Pooja Iyer'], 21, 75, ['ml', 'mlops', 'ai'], 200, [priya, U('Yash Deshpande'), U('Aarav Kulkarni')], 'upcoming'],
    ['Resume & LinkedIn Clinic', 'Alumni reviewed student resumes live and shared what recruiters actually look at.', 'workshop', 'Karan Khanna', ['Karan Khanna', 'Simran Kaur'], -20, 90, ['resume', 'career'], 80, [priya, ...students.slice(1, 7)], 'completed'],
    ['Startup Stories: From Campus to Founder', 'Vikram Singh shared lessons from founding a fintech startup within a year of graduating.', 'talk', 'Vikram Singh', ['Vikram Singh'], -45, 75, ['startup', 'entrepreneurship'], 150, [priya, ...students.slice(3, 9)], 'completed'],
  ];
  const eventDocs = EVENTS.map(([title, description, type, host, speakers, days, duration, tags, maxAttendees, attendees, status]) => {
    const scheduledAt = daysFromNow(days, 17);
    const createdAt = daysFromNow(Math.min(days, 0) - 12);
    return {
      title, description, type, host: U(host), speakers: speakers.map(U), scheduledAt, duration,
      meetLink: status === 'upcoming' ? meet() : '', tags, maxAttendees,
      attendees: [...new Set(attendees.map(String))].map((id) => new mongoose.Types.ObjectId(id)),
      isPublished: true, status, createdAt, updatedAt: createdAt,
    };
  });
  const events = await Event.insertMany(eventDocs);
  console.log(`📅 Created ${events.length} events`);

  // ── Forum ──
  const A = (...names) => names.map(U);
  const THREADS = [
    ['How I prepared for Google interviews while working full-time', 'Sharing my six-month plan: two DSA problems a day, weekly mock interviews and a system design notebook. Happy to answer questions.', 'Rahul Mehta', 'career', ['google', 'interview', 'dsa'], -30, true, 412,
      A('Priya Sharma', 'Aarav Kulkarni', 'Rohit Pawar', 'Siddhi Patil', 'Sneha Desai'), [
        ['Priya Sharma', 'This is gold. How did you structure the system design notebook?', 'Rahul Mehta'],
        ['Rahul Mehta', 'One page per system: requirements, estimates, API, data model, bottlenecks. I redid each page after a week without looking.', 'Priya Sharma', true],
        ['Aarav Kulkarni', 'How many mock interviews were enough before you felt ready?', 'Priya Sharma'],
      ]],
    ['Best resources to learn system design in 2026', 'My shortlist of books, courses and open-source designs worth your time, in the order I would read them.', 'Amit Verma', 'technical', ['system-design', 'backend'], -24, false, 286,
      A('Priya Sharma', 'Rohit Pawar', 'Aarav Kulkarni', 'Rahul Mehta'), [
        ['Rohit Pawar', 'Is it okay to start system design in third year or is it too early?', 'Amit Verma'],
        ['Amit Verma', 'Not too early. Start with fundamentals like caching and queues, then read real architecture write-ups.', 'Rohit Pawar', true],
      ]],
    ['From campus to founder: what I wish I knew', 'I started my company six months after graduating. Here are the mistakes that cost me the most time and money.', 'Vikram Singh', 'career', ['startup', 'founder'], -40, false, 198,
      A('Rohit Pawar', 'Tanvi Bhosale', 'Ananya Joshi'), [
        ['Tanvi Bhosale', 'How did you find your first customer?', 'Vikram Singh'],
        ['Vikram Singh', 'Walked into forty shops with a laptop. Boring but effective.', 'Tanvi Bhosale'],
      ]],
    ['Final year project ideas that actually impress recruiters', 'Looking for ideas beyond another to-do app. What did you build that got noticed?', 'Priya Sharma', 'campus', ['project', 'final-year'], -18, false, 233,
      A('Aarav Kulkarni', 'Neha Kapoor', 'Karan Khanna', 'Sneha Desai'), [
        ['Sneha Desai', 'Build something with real users, even ten. A small recommender for the college library worked for me.', 'Priya Sharma', true],
        ['Karan Khanna', 'Ship it publicly. A live URL and a short write-up beats a polished report.', 'Priya Sharma'],
        ['Neha Kapoor', 'A security audit of a college system with permission is a great one.', 'Priya Sharma'],
      ]],
    ['Which language should I pick for backend: Go, Java or Node?', 'I know basic Java and Python. Which one gives the best return for a first backend job in India?', 'Rohit Pawar', 'technical', ['backend', 'golang', 'java'], -10, false, 175,
      A('Priya Sharma', 'Aarav Kulkarni'), [
        ['Amit Verma', 'Pick one and go deep. Go is great for services but Java has far more openings in India.', 'Rohit Pawar'],
        ['Rahul Mehta', 'Agree. Concepts transfer; employers want depth in one stack.', 'Rohit Pawar'],
      ]],
    ['Cybersecurity: how to start in your second year', 'Where should a second-year IT student begin? CTFs, certifications or open-source tools?', 'Neha Kapoor', 'career', ['cybersecurity', 'ctf'], -15, false, 121,
      A('Omkar Jadhav', 'Ritu Rani'), [
        ['Ritu Rani', 'CTFs first for fun and fundamentals, then Security+ if you want structure. Write up every challenge you solve.', 'Neha Kapoor', true],
        ['Shruti Menon', 'Consulting teams love candidates with public write-ups.', 'Neha Kapoor'],
      ]],
    ['Is a Masters abroad worth it in 2026?', 'Honest thoughts from those who went: finances, job market and returning to India.', 'Aarav Kulkarni', 'mentorship', ['masters', 'abroad'], -22, false, 304,
      A('Priya Sharma', 'Yash Deshpande', 'Maya Kulkarni'), [
        ['Maya Kulkarni', 'Worth it if you have a clear plan. Budget for 18 months of runway after graduation.', 'Aarav Kulkarni'],
        ['Rohan Das', 'Choose a program with strong co-op or industry links. It matters more than ranking.', 'Aarav Kulkarni'],
      ]],
    ['Campus placement season survival guide', 'Tips from last year on aptitude rounds, group discussions and managing multiple offers.', 'Simran Kaur', 'campus', ['placements', 'tips'], -35, true, 520,
      A('Priya Sharma', 'Aarav Kulkarni', 'Neha Kapoor', 'Siddhi Patil', 'Rohit Pawar', 'Rahul Mehta'), [
        ['Aarav Kulkarni', 'Thank you! How early should we start aptitude practice?', 'Simran Kaur'],
        ['Simran Kaur', 'Three months before is plenty if you practice daily for 30 minutes.', 'Aarav Kulkarni', true],
        ['Neha Kapoor', 'Pinning this for my batch.', 'Simran Kaur'],
      ]],
    ['Getting started with open source as a student', 'A list of beginner-friendly projects and how to make a first contribution.', 'Karan Khanna', 'general', ['opensource', 'github'], -12, false, 143,
      A('Siddhi Patil', 'Aditya Rane', 'Priya Sharma'), [
        ['Siddhi Patil', 'Which project would you suggest for a C++ person?', 'Karan Khanna'],
        ['Karan Khanna', 'Look at LLVM docs issues or Godot. Docs fixes are a great first PR.', 'Siddhi Patil'],
      ]],
    ['Switching from mechanical to software: is it possible?', 'I love coding more than CAD. Has anyone made the move and how?', 'Karthik Iyer', 'career', ['career-switch', 'mechanical'], -8, false, 98,
      A('Meera Nair'), [
        ['David D\'Souza', 'Robotics is a natural bridge. Learn Python and ROS and build one working project.', 'Karthik Iyer', true],
        ['Arjun Nair', 'Automotive software roles also welcome mechanical backgrounds. Look at simulation and controls.', 'Karthik Iyer'],
      ]],
    ['Tips for a frontend portfolio that gets replies', 'Three projects, one case study each, and performance numbers. Here is the template I use when reviewing portfolios.', 'Karan Khanna', 'technical', ['frontend', 'portfolio', 'react'], -6, false, 187,
      A('Ananya Joshi', 'Tanvi Bhosale', 'Priya Sharma'), [
        ['Ananya Joshi', 'The case study tip changed my portfolio. Thanks!', 'Karan Khanna'],
      ]],
    ['Looking for study partners for the GATE exam', 'Planning to prepare together this semester. Weekly mock tests and doubt sessions.', 'Aditya Rane', 'general', ['gate', 'study'], -3, false, 64,
      A('Tanvi Bhosale'), [
        ['Siddhi Patil', 'Count me in. Posting a group link tomorrow.', 'Aditya Rane'],
      ]],
  ];
  // More replies for each thread above (same order), so every discussion has a few voices from students and alumni.
  // [author, text, upvoter?]: they are added after the replies listed in the thread, so the times stay in order.
  const MORE_REPLIES = [
    [['Ananya Joshi', 'Did you track which topics kept failing in the mocks? I keep repeating the same graph mistakes.', 'Rahul Mehta'],
     ['Rahul Mehta', 'Yes, a simple sheet with the topic and the reason I missed it. After a month the pattern was obvious.', 'Ananya Joshi']],
    [['Maya Kulkarni', 'Add the AWS Well-Architected whitepapers to the list. They give you the vocabulary interviewers use.', 'Amit Verma'],
     ['Priya Sharma', 'Saving this reading order. Starting with caching this week.', 'Amit Verma'],
     ['Rahul Mehta', 'Draw every design on paper first. It exposes the gaps faster than any course.', 'Rohit Pawar']],
    [['Ananya Joshi', 'How long did you run without a salary before the first revenue?', 'Vikram Singh'],
     ['Vikram Singh', 'Eight months, with savings and one small consulting gig. Keep your runway honest from day one.', 'Ananya Joshi'],
     ['Anjali Patel', 'Talk to customers before writing code. Most of my early mistakes were building things nobody asked for.', 'Rohit Pawar']],
    [['Aarav Kulkarni', 'I am thinking of a placement-tracking dashboard for our own department. Does that sound too small?', 'Priya Sharma']],
    [['Neha Joshi', 'For a first job, Java plus Spring gets the most interviews. You can add Go after a year.', 'Rohit Pawar'],
     ['Aarav Kulkarni', 'I went with Node because I already knew JavaScript. Shipping a project mattered more than the choice.', 'Rohit Pawar'],
     ['Rohit Pawar', 'Thanks all. I will build one small service in Java and decide after that.', 'Amit Verma']],
    [['Siddhi Patil', 'Are there any beginner CTFs you would recommend that run during the semester?', 'Neha Kapoor'],
     ['Ritu Rani', 'picoCTF is a good start, and it stays online all year. Do the web and forensics tracks first.', 'Siddhi Patil'],
     ['Neha Kapoor', 'Thanks! Starting with picoCTF this weekend.', 'Ritu Rani']],
    [['Priya Sharma', 'Did you apply for scholarships before or after getting admits?', 'Aarav Kulkarni'],
     ['Maya Kulkarni', 'Both. Some deadlines come before the admit, so check each university early.', 'Priya Sharma'],
     ['Yash Deshpande', 'Also talk to recent alumni at your target schools. Their advice on housing and part-time work was very practical.', 'Aarav Kulkarni']],
    [['Rohit Pawar', 'Is it fine to accept an offer and keep interviewing for a dream company?', 'Simran Kaur'],
     ['Simran Kaur', 'Check your college policy first, since many have a one-offer rule. If it allows, be transparent with recruiters.', 'Rohit Pawar'],
     ['Rahul Mehta', 'Whatever you do, never go back on a signed offer. This community is small and people remember.', 'Aarav Kulkarni']],
    [['Priya Sharma', 'Started on a docs issue in a small repo yesterday. Thank you for the push!', 'Karan Khanna'],
     ['Karan Khanna', 'Nice! Mention the issue number in your PR title and be patient with reviews.', 'Priya Sharma'],
     ['Rahul Mehta', 'Reading the contributing guide first saves a lot of back and forth.', 'Aditya Rane']],
    [['Meera Nair', 'I made a similar switch from civil. A small portfolio of three projects got me interviews faster than extra certificates.', 'Karthik Iyer'],
     ['Karthik Iyer', 'That is encouraging. Which project got you the first call?', 'Meera Nair'],
     ['Meera Nair', 'A load-estimation tool for site data. It tied my old field to the new one.', 'Karthik Iyer']],
    [['Priya Sharma', 'Do you keep the case study in the README or on a separate page?', 'Karan Khanna'],
     ['Karan Khanna', 'A short summary in the README that links to a longer page on your site.', 'Priya Sharma'],
     ['Tanvi Bhosale', 'Performance numbers like Lighthouse scores really stand out. Adding them now.', 'Karan Khanna']],
    [['Aditya Rane', 'Plan: a mock test every Sunday and a doubt session on Wednesday. Join if the timing works.', 'Siddhi Patil'],
     ['Tanvi Bhosale', 'Wednesday evening works for me. Which subjects will you start with?', 'Aditya Rane'],
     ['Aditya Rane', 'Data structures and operating systems first, then we rotate.', 'Tanvi Bhosale']],
  ];
  const threadDocs = THREADS.map(([title, content, author, category, tags, days, isPinned, views, upvotes, baseReplies], idx) => {
    const replies = [...baseReplies, ...(MORE_REPLIES[idx] || [])];
    const createdAt = daysFromNow(days, 11);
    return {
      title, content, author: U(author), category, tags, upvotes, views, isPinned,
      replies: replies.map(([by, text, upvoter, isAccepted], i) => {
        const at = hoursAfter(createdAt, 5 + i * 7 + (i % 2) * 3); // always after the post, in order
        return { author: U(by), content: text, upvotes: upvoter ? [U(upvoter)] : [], isAccepted: !!isAccepted, createdAt: at, updatedAt: at };
      }),
      createdAt, updatedAt: createdAt,
    };
  });
  const threads = await ForumPost.insertMany(threadDocs);
  console.log(`💬 Created ${threads.length} forum threads`);

  // ── Chat ──
  const room = (a, b) => [String(a), String(b)].sort().join('_');
  const chatDocs = [];
  const chat = (a, b, lines, startDays, unreadFromLast = 0) => {
    const r = room(a, b);
    lines.forEach(([fromFirst, text], i) => {
      const sender = fromFirst ? a : b, other = fromFirst ? b : a;
      const at = hoursAfter(daysFromNow(startDays, 10), i * 0.4 + Math.floor(i / 4) * 3);
      const unread = i >= lines.length - unreadFromLast;
      chatDocs.push({ room: r, sender, content: text, type: 'text', readBy: unread ? [sender] : [sender, other], createdAt: at, updatedAt: at });
    });
  };
  chat(priya, rahul, [
    [true, 'Hi Rahul! I saw your forum post on Google prep and had a couple of questions.'],
    [false, 'Hey Priya! Of course, ask away.'],
    [true, 'I am preparing for SDE internships and system design feels like the weakest area.'],
    [false, 'That is very common. Do you want to book a session so we can go through one design end to end?'],
    [true, 'Yes please. I just requested one for tomorrow evening.'],
    [false, 'Got it, I confirmed it. The meet link is on the session. Bring a design you have tried so far.'],
    [true, 'Will do. I will try a URL shortener and a chat app tonight.'],
    [false, 'Perfect. Start with requirements and rough numbers before drawing boxes.'],
    [true, 'Thank you so much, see you tomorrow!'],
    [false, 'See you then. Good luck with the practice.'],
  ], -2, 1);
  chat(priya, U('Sneha Desai'), [
    [true, 'Hi Sneha, thanks again for the ML project session. I started on MovieLens.'],
    [false, 'That is great to hear! Which model are you trying first?'],
    [true, 'Matrix factorisation as a baseline, then a neural approach.'],
    [false, 'Nice. Remember to hold out a time-based test set instead of a random split.'],
    [true, 'Good point, I will change that. Thanks!'],
  ], -12);
  chat(U('Aarav Kulkarni'), rahul, [
    [true, 'Hi Rahul, I have requested a mock interview session.'],
    [false, 'Saw it. I will confirm after checking my calendar.'],
    [true, 'No rush, thank you!'],
  ], -1, 1);
  chat(U('Ananya Joshi'), U('Karan Khanna'), [
    [true, 'Hi Karan, I made the Lighthouse fixes you suggested. Score is 94 now!'],
    [false, 'Excellent work. Lazy-load that hero image and you will hit 98.'],
    [true, 'On it. Thanks for the portfolio review!'],
    [false, 'Anytime. Share the final version.'],
  ], -7);
  chat(U('Rohit Pawar'), U('Amit Verma'), [
    [true, 'Sir, I fixed the goroutine leak you spotted in my URL shortener.'],
    [false, 'Good. Add a context timeout on the DB calls too.'],
    [true, 'Done. Thank you for the review!'],
  ], -15);
  chat(U('Neha Kapoor'), U('Ritu Rani'), [
    [true, 'Hi Ritu, I solved my first five CTF challenges and started writing them up.'],
    [false, 'That is exactly the right habit. Post the write-ups on your GitHub.'],
    [true, 'Will do. Which cert should I do after that?'],
    [false, 'Security+ is a good start. Let us discuss it in our next session.'],
  ], -20, 1);
  const messages = await Message.insertMany(chatDocs);
  console.log(`✉️  Created ${messages.length} chat messages`);

  // ── Study groups ──
  const grp = (name, description, subject, creator, members, tags, schedule, department, lines, days) => ({
    name, description, subject, creator: U(creator), members: members.map(U), maxMembers: 10, tags, schedule, department,
    meetLink: meet(), isActive: true, isPublic: true,
    messages: lines.map(([by, content], i) => ({ sender: U(by), content, createdAt: hoursAfter(daysFromNow(days, 19), i * 0.7) })),
    createdAt: daysFromNow(days - 3), updatedAt: daysFromNow(days),
  });
  const groups = await StudyGroup.insertMany([
    grp('ML Study Circle', 'Weekly sessions on machine learning concepts and mini projects.', 'Machine Learning', 'Priya Sharma',
      ['Priya Sharma', 'Yash Deshpande', 'Aarav Kulkarni', 'Ananya Joshi'], ['ml', 'python', 'ai'], 'Saturdays 3-5 PM', CE, [
        ['Priya Sharma', 'This week: bias-variance trade-off and cross-validation. Notebook is in the shared drive.'],
        ['Yash Deshpande', 'I will present the feature engineering part.'],
        ['Aarav Kulkarni', 'Can we also cover regularisation?'],
        ['Priya Sharma', 'Yes, added to the agenda.'],
      ], -2),
    grp('DSA Interview Prep', 'Daily problem solving and mock interviews for placement season.', 'Data Structures & Algorithms', 'Aarav Kulkarni',
      ['Aarav Kulkarni', 'Priya Sharma', 'Rohit Pawar', 'Tanvi Bhosale', 'Aditya Rane'], ['dsa', 'leetcode', 'placements'], 'Daily 8-9 PM', CE, [
        ['Aarav Kulkarni', 'Today\'s problem: longest substring without repeating characters.'],
        ['Rohit Pawar', 'Sliding window with a hash map, O(n).'],
        ['Priya Sharma', 'Added a Go solution to the repo.'],
        ['Tanvi Bhosale', 'Still struggling with sliding windows, can someone explain?'],
        ['Aarav Kulkarni', 'Let us do a walkthrough tomorrow at 8.'],
      ], -1),
    grp('System Design Weekly', 'Pick one real-world system each week and design it together.', 'System Design', 'Rohit Pawar',
      ['Rohit Pawar', 'Priya Sharma', 'Siddhi Patil', 'Aarav Kulkarni'], ['system-design', 'backend', 'scalability'], 'Sundays 6-8 PM', CE, [
        ['Rohit Pawar', 'This Sunday: design a rate limiter. Come with a token-bucket sketch.'],
        ['Priya Sharma', 'I will bring a sliding-window variant too.'],
        ['Siddhi Patil', 'Do we cover distributed rate limiting?'],
      ], -4),
    grp('MERN Project Guild', 'Build and review full-stack projects together.', 'Web Development', 'Ananya Joshi',
      ['Ananya Joshi', 'Tanvi Bhosale', 'Aditya Rane', 'Meera Nair'], ['react', 'node', 'mongodb'], 'Fridays 5-7 PM', IT, [
        ['Ananya Joshi', 'Sprint goal: auth and a dashboard page.'],
        ['Tanvi Bhosale', 'I will do the login form and validation.'],
        ['Aditya Rane', 'I am setting up the Express API with JWT.'],
      ], -3),
  ]);
  console.log(`📚 Created ${groups.length} study groups`);

  // ── Achievements (points on each user = sum of their achievements) ──
  const ACH = {
    first_login: ['First Steps', 'Logged into AlumiNet for the first time', '👋', 10],
    profile_complete: ['Profile Pro', 'Completed your profile with all details', '✨', 25],
    first_session: ['First Session', 'Booked your first mentorship session', '🎯', 30],
    five_sessions: ['Mentorship Seeker', 'Completed 5 mentorship sessions', '🏆', 100],
    verified: ['Verified Member', 'Got your account verified by admin', '✅', 50],
    first_post: ['Forum Voice', 'Posted your first forum discussion', '💬', 20],
    helpful_member: ['Helpful Member', 'Received 10 upvotes on your posts', '⭐', 75],
    mentor_of_month: ['Mentor of the Month', 'Recognised as the most helpful mentor', '🌟', 100],
    event_host: ['Event Host', 'Hosted your first webinar or talk', '🎤', 60],
    study_leader: ['Study Leader', 'Created a study group with 5+ members', '📚', 40],
  };
  const GRANTS = {
    'Priya Sharma': [['first_login', -80], ['profile_complete', -78], ['verified', -75], ['first_post', -18], ['first_session', -46], ['study_leader', -2]],
    'Rahul Mehta': [['first_login', -150], ['profile_complete', -148], ['verified', -147], ['first_post', -30], ['helpful_member', -20], ['event_host', -60], ['mentor_of_month', -15]],
    'Sneha Desai': [['first_login', -120], ['verified', -118], ['helpful_member', -25], ['event_host', -10]],
    'Amit Verma': [['first_login', -140], ['verified', -138], ['first_post', -24], ['helpful_member', -22]],
    'Vikram Singh': [['verified', -130], ['first_post', -40], ['event_host', -45]],
    'Karan Khanna': [['verified', -100], ['first_post', -12], ['event_host', -20]],
    'Anjali Patel': [['verified', -110], ['first_login', -112]],
    'Aarav Kulkarni': [['first_login', -90], ['verified', -88], ['first_session', -33], ['first_post', -22]],
    'Rohit Pawar': [['first_login', -85], ['verified', -83], ['first_session', -40], ['first_post', -10], ['study_leader', -4]],
    'Ananya Joshi': [['first_login', -70], ['verified', -68], ['first_session', -30]],
    'Neha Kapoor': [['first_login', -95], ['verified', -93], ['first_session', -26], ['first_post', -15]],
    'Yash Deshpande': [['first_login', -60], ['verified', -58]],
    'Aluminet Admin': [['first_login', -170]],
  };
  const achDocs = [];
  const pointsFor = {};
  Object.entries(GRANTS).forEach(([name, list]) => list.forEach(([type, days]) => {
    const [title, description, icon, points] = ACH[type];
    const earnedAt = daysFromNow(days);
    achDocs.push({ user: U(name), type, title, description, icon, points, earnedAt, createdAt: earnedAt, updatedAt: earnedAt });
    pointsFor[name] = (pointsFor[name] || 0) + points;
  }));
  await Achievement.insertMany(achDocs);
  userDocs.forEach((u) => { u.points = pointsFor[u.name] || 0; });
  console.log(`🏆 Created ${achDocs.length} achievements`);

  // ── Fraud logs (resolved) ──
  await FraudLog.insertMany([
    { user: U('Rohit Pawar'), ip: '103.21.58.14', action: 'POST /api/forum', reason: 'Write rate limit exceeded (612 tracked requests in 60s, limit 600)', score: 30, resolved: true, resolvedBy: admin,
      meta: { limit: 600, windowSeconds: 60, resolution: 'Confirmed a scripted test; no action needed.' }, createdAt: daysFromNow(-16), updatedAt: daysFromNow(-15) },
    { user: U('Siddhi Patil'), ip: '49.36.102.77', action: 'POST /auth/login', reason: 'Too many failed logins (more than 5 in 15 minutes); IP and email locked out for 15 minutes', score: 0, resolved: true, resolvedBy: U('Aluminet Moderator'),
      meta: { email: byName['Siddhi Patil'].email, resolution: 'User forgot their password.' }, createdAt: daysFromNow(-8), updatedAt: daysFromNow(-8) },
  ]);
  console.log('🚩 Created 2 resolved fraud logs');

  // ── Notifications ──
  const N = (recipient, sender, type, title, message, link, days, isRead = false) => {
    const at = daysFromNow(days);
    return { recipient: U(recipient), sender: sender ? U(sender) : undefined, type, title, message, link, isRead, createdAt: at, updatedAt: at };
  };
  const notifs = [
    // Priya
    N('Priya Sharma', 'Rahul Mehta', 'session_confirmed', 'Session confirmed', 'Rahul Mehta confirmed "System design interview prep" for tomorrow.', '/sessions', 0),
    N('Priya Sharma', 'Rahul Mehta', 'event_reminder', 'Event this week', 'Cracking Big Tech Interviews starts in 3 days. You are registered.', '/events', 0),
    N('Priya Sharma', 'Sneha Desai', 'forum_reply', 'New reply on your thread', 'Sneha Desai replied to "Final year project ideas that actually impress recruiters".', '/forum', -4, true),
    N('Priya Sharma', 'Rahul Mehta', 'job_posted', 'New job: STEP Internship', 'Rahul Mehta posted an internship at Google that matches your skills.', '/jobs', -2),
    N('Priya Sharma', 'Aarav Kulkarni', 'study_group_invite', 'Study group joined', 'Aarav Kulkarni added you to DSA Interview Prep.', '/study-groups', -9, true),
    N('Priya Sharma', null, 'achievement_earned', 'Achievement unlocked: Study Leader', '📚 Created a study group with 5+ members (+40 points)', '/achievements', -2, true),
    N('Priya Sharma', null, 'verification_approved', 'Account verified!', 'Your account has been verified. You now have full access.', '/dashboard', -75, true),
    // Rahul
    N('Rahul Mehta', 'Aarav Kulkarni', 'session_request', 'New session request from Aarav Kulkarni', 'Topic: Cracking product-company interviews', '/sessions', 0),
    N('Rahul Mehta', 'Rohit Pawar', 'session_request', 'New session request from Rohit Pawar', 'Topic: Go backend career advice', '/sessions', -1),
    N('Rahul Mehta', 'Priya Sharma', 'forum_reply', 'New reply on your thread', 'Priya Sharma replied to "How I prepared for Google interviews while working full-time".', '/forum', -29, true),
    N('Rahul Mehta', null, 'achievement_earned', 'Achievement unlocked: Mentor of the Month', '🌟 Recognised as the most helpful mentor (+100 points)', '/achievements', -15, true),
    N('Rahul Mehta', 'Siddhi Patil', 'session_confirmed', 'Session booked', 'Siddhi Patil\'s session "Open source for beginners" is confirmed for 3 days from now.', '/sessions', -3, true),
    // Others
    N('Sneha Desai', 'Neha Kapoor', 'session_request', 'New session request from Neha Kapoor', 'Topic: Using AWS as a student', '/sessions', -1),
    N('Amit Verma', 'Priya Sharma', 'session_request', 'New session request from Priya Sharma', 'Topic: Breaking into distributed systems', '/sessions', -1),
    N('Karan Khanna', 'Siddhi Patil', 'session_request', 'New session request from Siddhi Patil', 'Topic: Is frontend right for me?', '/sessions', -2),
    N('Anjali Patel', 'Meera Nair', 'session_request', 'New session request from Meera Nair', 'Topic: Hardware product management', '/sessions', -2),
    N('Vikram Singh', 'Tanvi Bhosale', 'session_request', 'New session request from Tanvi Bhosale', 'Topic: Startup ideas from campus problems', '/sessions', -1),
    N('Aarav Kulkarni', 'Sneha Desai', 'job_posted', 'New job: Applied Scientist Intern', 'Sneha Desai posted an internship at Amazon.', '/jobs', -6, true),
    N('Ananya Joshi', 'Karan Khanna', 'job_posted', 'New job: Frontend Engineer', 'Karan Khanna posted an opening at Adobe.', '/jobs', -8),
    N('Neha Kapoor', 'Ritu Rani', 'job_posted', 'New internship: Security Operations', 'Ritu Rani posted an internship at Cisco.', '/jobs', -5),
    N('Rohit Pawar', 'Amit Verma', 'forum_reply', 'New reply on your thread', 'Amit Verma replied to "Which language should I pick for backend".', '/forum', -9, true),
    N('Rohit Pawar', null, 'achievement_earned', 'Achievement unlocked: Study Leader', '📚 Created a study group with 5+ members (+40 points)', '/achievements', -4),
    N('Yash Deshpande', 'Sneha Desai', 'session_confirmed', 'Session confirmed', 'Sneha Desai confirmed "Building a data science portfolio".', '/sessions', -2),
    N('Ananya Joshi', null, 'achievement_earned', 'Achievement unlocked: First Session', '🎯 Booked your first mentorship session (+30 points)', '/achievements', -30, true),
    N('Neha Kapoor', 'Ritu Rani', 'forum_reply', 'New reply on your thread', 'Ritu Rani replied to "Cybersecurity: how to start in your second year".', '/forum', -14, true),
    N('Tanvi Bhosale', 'Amit Verma', 'session_confirmed', 'Session confirmed', 'Amit Verma confirmed "First year: what should I focus on?".', '/sessions', -1),
    N('Aditya Rane', 'Maya Kulkarni', 'session_confirmed', 'Session confirmed', 'Maya Kulkarni confirmed "Intro to cloud computing".', '/sessions', -1),
    N('Aditya Rane', 'Tanvi Bhosale', 'study_group_invite', 'Study group joined', 'Tanvi Bhosale added you to DSA Interview Prep.', '/study-groups', -8, true),
    N('Siddhi Patil', 'Rahul Mehta', 'session_confirmed', 'Session confirmed', 'Rahul Mehta confirmed "Open source for beginners".', '/sessions', -3),
    N('Aluminet Admin', null, 'mention', 'Verification queue', '5 accounts are waiting for verification review.', '/admin/verify', 0),
    // Pending users
    N('Gaurav Pawar', null, 'mention', 'Verification submitted', 'Your verification request is under review.', '/verify', -2),
    N('Zoya Sheikh', null, 'mention', 'Verification submitted', 'Your verification request is under review.', '/verify', -1),
  ];
  await Notification.insertMany(notifs);
  console.log(`🔔 Created ${notifs.length} notifications`);

  // ── Users are inserted last so every reference above already exists ──
  await User.insertMany(userDocs);
  console.log(`👥 Created ${userDocs.length} users`);

  const alumniCount = userDocs.filter((u) => u.role === 'alumni').length;
  const studentCount = userDocs.filter((u) => u.role === 'student').length;
  console.log(`\n✅ Seed complete: 2 admins, ${alumniCount} alumni, ${studentCount} students (password: ${PASSWORD})\n`);
  console.log('Main demo logins:');
  console.log(`  Student : ${byName['Priya Sharma'].email}  (Priya Sharma)`);
  console.log(`  Alumni  : ${byName['Rahul Mehta'].email}  (Rahul Mehta)`);
  console.log('  Admin   : aluminet.admin@mitaoe.ac.in');
  console.log('  Admin   : aluminet.moderator@mitaoe.ac.in');
  await mongoose.disconnect();
  process.exit(0);
};

seed().catch((err) => { console.error(err); process.exit(1); });
