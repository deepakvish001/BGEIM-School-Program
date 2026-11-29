// Builds the PDFs in the repo root from the HTML files in source/ using headless Chromium.
// Usage: node scripts/build-pdf.js [source-file.html ...]
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');

const DOCS = [
  {
    src: 'course-curriculum.html',
    out: 'BGIEM_AI_Workshop_Course_Curriculum.pdf',
    title: 'Course Curriculum - AI Awareness & Hands-on Workshop for School Students',
    subject: 'Module-wise curriculum for the AI workshop conducted by BGIEM in schools',
    keywords: ['BGIEM', 'AI workshop', 'school outreach', 'course curriculum'],
  },
  {
    src: 'workshop-plan.html',
    out: 'BGIEM_AI_Innovation_Lab_Workshop_Plan.pdf',
    title: 'AI Innovation Lab - Workshop Plan',
    subject: 'Hands-on AI lab workshop plan for school students',
    keywords: ['BGIEM', 'AI Innovation Lab', 'workshop plan', 'school outreach'],
  },
  ...[
    ['Billabong High International School', 'Billabong High'],
    ['Satya Prakash Public School', 'Satya Prakash Public School'],
  ].map(([name, short]) => ({
    src: 'workshop-proposal.html',
    vars: { SCHOOL_NAME: name, SCHOOL_SHORT: short },
    out: `BGIEM_AI_Workshop_Proposal_${name.replace(/ /g, '_')}.pdf`,
    title: `Workshop Proposal - ${name}, Jabalpur`,
    subject: 'Proposal for a hands-on AI workshop for students of Classes 8 to 12',
    keywords: ['BGIEM', 'AI workshop', 'proposal', name],
  })),
  {
    // Common proposal: school, classes and date are left blank to be filled in by hand.
    src: 'code-the-voice-proposal.html',
    vars: {
      DATE: '<span class="fill mid"></span>',
      SCHOOL_NAME: '<span class="fill long"></span>',
      SCHOOL_CITY: '<span class="fill long"></span>',
      CLASS_FROM: '<span class="fill short"></span>',
      CLASS_TO: '<span class="fill short"></span>',
    },
    out: 'BGIEM_Code_the_Voice_Proposal.pdf',
    title: 'Code the Voice - The 3-Day AI Voice Agent Bootcamp - Proposal',
    subject: 'Proposal for a three-day hands-on AI voice agent bootcamp for school students',
    keywords: ['BGIEM', 'Code the Voice', 'AI voice agent', 'bootcamp', 'proposal'],
  },
  {
    src: 'ctv-trainer-guide.html',
    out: 'BGIEM_Code_the_Voice_Trainer_Guide.pdf',
    title: 'Code the Voice - Trainer Guide',
    subject: 'How to run the 3-day AI voice agent bootcamp: setup, run-sheets, accounts and troubleshooting',
    keywords: ['BGIEM', 'Code the Voice', 'trainer guide', 'bootcamp'],
  },
  {
    src: 'ctv-student-handbook.html',
    out: 'BGIEM_Code_the_Voice_Student_Handbook.pdf',
    title: 'Code the Voice - Student Handbook',
    subject: 'Step-by-step handbook for students of the 3-day AI voice agent bootcamp',
    keywords: ['BGIEM', 'Code the Voice', 'student handbook', 'bootcamp'],
  },
];

// Optional filter: `node scripts/build-pdf.js ctv-trainer-guide.html` builds only the
// documents whose source file name is given; with no arguments every PDF is built.
const only = process.argv.slice(2);
const selected = only.length ? DOCS.filter(d => only.includes(d.src)) : DOCS;
if (only.length && !selected.length) {
  console.error('No document matches:', only.join(', '));
  process.exit(1);
}

(async () => {
  const browser = await chromium.launch();
  for (const d of selected) {
    const out = path.join(root, d.out);
    // Templates with {{VARS}} are filled into a temporary copy next to the source,
    // so that relative asset paths still resolve.
    let src = path.join(root, 'source', d.src);
    let tmp = null;
    if (d.vars) {
      const html = fs.readFileSync(src, 'utf8')
        .replace(/\{\{(\w+)\}\}/g, (m, k) => (k in d.vars ? d.vars[k] : m));
      tmp = src = path.join(root, 'source', `.build-${process.pid}-${path.basename(d.out, '.pdf')}.html`);
      fs.writeFileSync(tmp, html);
    }
    const page = await browser.newPage();
    try {
      await page.goto('file://' + src, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      await page.pdf({ path: out, preferCSSPageSize: true, printBackground: true });
    } finally {
      await page.close();
      if (tmp) fs.unlinkSync(tmp);
    }

    // Document properties (optional: needs `npm install`)
    try {
      const { PDFDocument } = require('pdf-lib');
      const doc = await PDFDocument.load(fs.readFileSync(out));
      doc.setTitle(d.title);
      doc.setAuthor('Deepak Vishwakarma, Trainer, BGIEM');
      doc.setSubject(d.subject);
      doc.setKeywords(d.keywords);
      doc.setCreator('Baderia Global Institute of Engineering & Management, Jabalpur');
      fs.writeFileSync(out, await doc.save());
    } catch (e) {
      console.warn('Skipped PDF metadata:', e.message);
    }
    console.log('Wrote', d.out);
  }
  await browser.close();
})();
