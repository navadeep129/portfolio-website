// ============================================================
//  EDIT THIS FILE WITH YOUR OWN DETAILS — the whole site reads from here.
// ============================================================
module.exports = {
  name: 'Navadeep',
  initials: 'N',
  roleLine: 'Website Developer · Python · AI Engineer · Student',
  roles: ['Website Developer', 'Python Developer', 'AI Engineer'], // typing animation
  tagline: 'I build with Python and AI, and I make websites that are fast, clean and easy to use.',
  resumeUrl: '', // e.g. '/resume.pdf' (put the file in /public). Leave '' to hide the button.

  about:
    "I'm Navadeep, a B.Tech student at HITAM with a diploma in Computer Science & Engineering. " +
    'I build with Python and AI, and I make websites that are fast, clean and easy to use. ' +
    "I'm looking for internships and projects where I can learn and ship real work.",
  highlights: [
    { label: 'Currently', value: 'B.Tech student, HITAM' },
    { label: 'Focus', value: 'Website development' },
    { label: 'Open to', value: 'Internships & projects' },
  ],

  // icon: one of the keys in views/icons.ejs
  skills: [
    { name: 'Website Development', icon: 'code' },
    { name: 'Python', icon: 'python' },
    { name: 'AI Engineering', icon: 'ai' },
  ],

  education: [
    { status: 'Currently studying', current: true, title: 'B.Tech', place: 'HITAM' },
    { status: 'Completed', title: 'Diploma in Computer Science & Engineering', place: '' },
  ],

  projects: [
    {
      title: 'Portfolio website',
      description: 'A Node.js + MySQL site with a contact form, login, notes dashboard and inbox, packaged with Docker for AWS.',
      tech: ['Node.js', 'MySQL', 'Docker', 'AWS'],
    },
    {
      title: 'AI study assistant',
      description: 'A Python chatbot that answers questions from class notes and PDFs using an LLM and document search.',
      tech: ['Python', 'LLMs', 'LangChain', 'Streamlit'],
    },
    {
      title: 'Student result predictor',
      description: 'A machine-learning model that predicts exam performance from attendance and internal marks, with charts of the key factors.',
      tech: ['Python', 'scikit-learn', 'Pandas', 'Matplotlib'],
    },
    {
      title: 'Campus events website',
      description: 'A responsive site where students browse and register for college events.',
      tech: ['HTML', 'CSS', 'JavaScript', 'Node.js'],
    },
  ],

  contact: {
    intro: "Have an internship, project or question? Send me a message and I'll get back to you.",
    location: 'Based in Hyderabad, India',
    replyTime: 'Usually replies within a day',
  },
};
