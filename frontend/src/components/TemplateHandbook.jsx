import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { 
  BookOpen, FileText, CheckCircle2, ShieldCheck, PenTool, 
  ChevronRight, Info, Layers, ArrowUpRight, Copy, Check, Printer, X
} from 'lucide-react';

const SECTIONS = [
  {
    id: 'about',
    title: 'About Humanoid-ReqSpec-Template',
    shortTitle: 'About Template',
    icon: Info,
    badge: 'Overview',
    description: 'Template version 1.0, authors, and institutional academic review.'
  },
  {
    id: 'introduction',
    title: 'Introduction for Humanoid-ReqSpec-Template',
    shortTitle: 'Introduction & Workflow',
    icon: BookOpen,
    badge: 'Foundations',
    description: 'Purpose, scope, ISO standard baseline, 4 specifications overview, and execution steps.'
  },
  {
    id: 'appendixA',
    title: 'Appendix A: Requirements Construct',
    shortTitle: 'Appendix A: Syntax & Boilerplates',
    icon: PenTool,
    badge: 'Syntax Guide',
    description: 'ISO 29148 clause 5.2.4 keywords, Rupp\'s boilerplate, and EARS sentence patterns.'
  },
  {
    id: 'appendixB',
    title: 'Appendix B: Verification and Validation (V&V)',
    shortTitle: 'Appendix B: V&V Guidelines',
    icon: ShieldCheck,
    badge: 'Quality & Methods',
    description: 'IEEE Std 1012-2024 V&V definitions, domain-specific criteria, and ISO 13482 safety methods.'
  }
];

export default function TemplateHandbook({ initialSection = 'about', onNavigateToSection = null, onClose = null }) {
  const [activeSectionId, setActiveSectionId] = useState(initialSection);
  const [copiedSnippet, setCopiedSnippet] = useState(null);

  useEffect(() => {
    if (initialSection) {
      setActiveSectionId(initialSection);
    }
  }, [initialSection]);

  const handleCopy = (text, id) => {
    navigator.clipboard.writeText(text);
    setCopiedSnippet(id);
    setTimeout(() => setCopiedSnippet(null), 2000);
  };

  return (
    <div className="w-full bg-white dark:bg-slate-900 rounded-[24px] shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col md:flex-row min-h-[780px] overflow-hidden">
      {/* Sidebar Navigation */}
      <aside className="w-full md:w-80 border-r border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900 p-5 flex flex-col gap-4 shrink-0">
        <div>
          <div className="flex items-center gap-2.5 mb-1.5">
            <div className="p-2 bg-blue-600 text-white rounded-xl shadow-xs">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white leading-tight">Template Handbook</h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">Humanoid-ReqSpec Specification Guide</p>
            </div>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
            Official guidelines, syntax construct models, and verification methods derived from ISO/IEC/IEEE standards.
          </p>
        </div>

        {/* Nav Items */}
        <nav className="flex flex-col gap-1.5 overflow-y-auto">
          {SECTIONS.map((sec) => {
            const Icon = sec.icon;
            const isActive = activeSectionId === sec.id;
            return (
              <button
                key={sec.id}
                onClick={() => setActiveSectionId(sec.id)}
                className={`w-full text-left p-3 rounded-xl transition-all cursor-pointer flex items-start gap-3 ${
                  isActive 
                    ? 'bg-blue-600 text-white shadow-sm shadow-blue-200 dark:shadow-none' 
                    : 'bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-100 dark:border-slate-700'
                }`}
              >
                <div className={`p-1.5 rounded-lg shrink-0 ${isActive ? 'bg-blue-500 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400'}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1 mb-0.5">
                    <span className="text-xs font-bold truncate">{sec.shortTitle}</span>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded-md font-medium shrink-0 ${
                      isActive ? 'bg-blue-700/60 text-blue-100' : 'bg-slate-200/70 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                    }`}>
                      {sec.badge}
                    </span>
                  </div>
                  <p className={`text-[11px] line-clamp-2 leading-normal ${isActive ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'}`}>
                    {sec.description}
                  </p>
                </div>
              </button>
            );
          })}
        </nav>

        {/* Bottom Metadata */}
        <div className="mt-auto pt-4 border-t border-slate-200/70 dark:border-slate-800 text-[11px] text-slate-400 dark:text-slate-500 space-y-1">
          <p className="font-semibold text-slate-600 dark:text-slate-300">Humanoid-ReqSpec-Template</p>
          <p>Version 1.0 • October 2025</p>
          <p>Universiti Malaya &amp; EUREKA Centre</p>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 p-6 md:p-10 overflow-y-auto max-h-[850px] space-y-8 bg-white dark:bg-slate-900">
        {activeSectionId === 'about' && <AboutContent />}
        {activeSectionId === 'introduction' && <IntroductionContent />}
        {activeSectionId === 'appendixA' && <AppendixAContent onCopy={handleCopy} copiedSnippet={copiedSnippet} />}
        {activeSectionId === 'appendixB' && <AppendixBContent />}
      </main>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// SECTION 1: ABOUT
// ─────────────────────────────────────────────────────────────────────────────
function AboutContent() {
  return (
    <div className="space-y-6 max-w-4xl">
      <div className="border-b border-slate-100 dark:border-slate-800 pb-5">
        <div className="inline-flex items-center gap-2 px-2.5 py-1 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 rounded-lg text-xs font-bold mb-2">
          <Info className="w-3.5 h-3.5" />
          Template Metadata &amp; Authorship
        </div>
        <h1 className="text-2xl md:text-3xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
          About Humanoid-ReqSpec-Template
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Official academic and industry specifications template for humanoid robot systems.
        </p>
      </div>

      {/* Main Statement Box */}
      <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 rounded-2xl p-6 text-slate-800 dark:text-slate-200 text-sm leading-relaxed space-y-4">
        <p className="font-medium text-base text-slate-900 dark:text-slate-100">
          Humanoid-ReqSpec-Template is a template for requirement specification for humanoid robot systems.
        </p>
        <div className="flex flex-wrap gap-4 text-xs font-semibold text-slate-600 dark:text-slate-300">
          <span className="px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-2xs">
            Template Version: <strong>1.0</strong>
          </span>
          <span className="px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-2xs">
            Published: <strong>October 2025</strong>
          </span>
        </div>
      </div>

      {/* Authorship & Reviewers */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-6 shadow-xs space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
            <span className="w-2 h-2 rounded-full bg-blue-600"></span>
            Created By
          </div>
          <div className="space-y-1">
            <h3 className="font-bold text-base text-slate-900 dark:text-slate-100">Yuhuan He</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Department of Software Engineering, Faculty of Computer Science and Information Technology, Universiti Malaya, Malaysia.
            </p>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
            <span className="w-2 h-2 rounded-full bg-emerald-600"></span>
            Reviewed By
          </div>
          <div className="space-y-3">
            <div className="space-y-0.5">
              <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100">Moon Ting Su</h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Department of Software Engineering, Faculty of Computer Science and Information Technology, Universiti Malaya, Malaysia.
              </p>
            </div>
            <div className="pt-2 border-t border-slate-100 dark:border-slate-700 space-y-0.5">
              <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100">Esyin Chew</h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                EUREKA Robotics Centre, Cardiff School of Technologies, Cardiff Metropolitan University, UK.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// SECTION 2: INTRODUCTION
// ─────────────────────────────────────────────────────────────────────────────
function IntroductionContent() {
  return (
    <div className="space-y-8 max-w-4xl text-slate-800 dark:text-slate-200 text-sm leading-relaxed">
      <div className="border-b border-slate-100 dark:border-slate-800 pb-5">
        <div className="inline-flex items-center gap-2 px-2.5 py-1 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 rounded-lg text-xs font-bold mb-2">
          <BookOpen className="w-3.5 h-3.5" />
          General Workflow &amp; Architecture
        </div>
        <h1 className="text-2xl md:text-3xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
          Introduction for Humanoid-ReqSpec-Template
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Rationale, scope, coverage of 4 specifications, relationship diagrams, and step-by-step implementation.
        </p>
      </div>

      {/* Purpose and Benefit */}
      <section className="space-y-3">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
          <span className="w-1.5 h-4 bg-blue-600 rounded-full"></span>
          Purpose and benefit
        </h2>
        <p>
          It is not easy to define the requirements of robotic systems including humanoid robots due to the heterogeneity of technologies involved (Brugali &amp; Reggiani, 2005). The purpose of Humanoid-ReqSpec-Template is to provide assistance for defining, capturing, and documenting the requirements of humanoid robot systems. There is no such template currently. Those involved in defining, capturing, and documenting the requirements of humanoid robot systems can benefit from this template.
        </p>
      </section>

      {/* Background */}
      <section className="space-y-3">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
          <span className="w-1.5 h-4 bg-blue-600 rounded-full"></span>
          Background
        </h2>
        <p>
          This template was derived mainly based on “ISO/IEC/IEEE 29148:2018 International Standard - Systems and software engineering - Lifecycle processes - Requirements engineering” (ISO/IEC/IEEE, 2018), which is a standard on requirements engineering that is applicable to any man-made systems, software-intensive systems, software and hardware products, and services related to those systems and products. Therefore, it was used as a base to derive the template.
        </p>
        <p>
          To cater for the unique characteristics of humanoids, this template also includes other categories of requirements, such as hardware; internal software; interfaces; kinematic and mechanical; vision, auditory and tactile perception; behavioural and interaction; task requirements; constraints; safety; and environmental. These categories of requirements were identified through a comprehensive review on the literature on requirements for humanoids.
        </p>
      </section>

      {/* Scope */}
      <section className="space-y-3">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
          <span className="w-1.5 h-4 bg-blue-600 rounded-full"></span>
          Scope
        </h2>
        <p>
          This template can be used for both types of humanoids described by Yoshida below: “Humanoid robots (or simply humanoids) is often used to refer to robots whose shape is close to humans. However, this definition varies depending on people: some say that a humanoid should have a &lt;&lt;full body&gt;&gt; including two arms and legs, exactly like a human, but others focus more on its communication or task capacities and extend the definition to a wheeled mobile robot that has an &lt;&lt;upper body&gt;&gt; including a head, a torso, and two arms” (Yoshida, 2019).
        </p>
        <p>
          The categories of requirements entailed by humanoids as stated in the second paragraph of background above can be relevant to non-humanoid robots, including those that mimic their real-world living counterparts such as robotic dog, robotic octopus (Wyss Institute, 2016), robotic kangaroo (Festo, 2014), and so on, that have head, limbs, capabilities (or tasks that they can do) and behaviour.
        </p>
        <p>
          Robots are “creation”. So, it all depends on how the creator of a robot perceives and intends the robot should look like, do and behave. Robots that do not mimic human appearance can be built to possess human’s characteristics. Therefore, this template can be adapted to cater for other types of robots.
        </p>
      </section>

      {/* Coverage */}
      <section className="space-y-4">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
          <span className="w-1.5 h-4 bg-blue-600 rounded-full"></span>
          Coverage
        </h2>
        <p>
          This template covers four (4) requirement specifications that could be produced, as listed below. This template also provides information on what requirement is and how to write well-formed requirements in Appendix A. It also provides guidelines on Verification and Validation (V&amp;V) of requirements and V&amp;V methods in Appendix B.
        </p>
        <p>
          The four (4) requirement specifications are described below. Figure I shows an overview of them.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
          <div className="p-4 bg-blue-50/60 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900/50 rounded-xl space-y-2">
            <h3 className="font-bold text-sm text-blue-900 dark:text-blue-300">
              1) Business Requirements Specification (BusinessRS)
            </h3>
            <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              Describes the organization's (acquirer’s) motivation for why the system/software/service of interest is being developed or changed. It also defines processes and policies/rules under which the system is/will be used and documents the top-level requirements from the perspective of stakeholders (such as users, operators, maintainers). Therefore, personnel from the business management level of the acquirer should actively participate or lead the development of BusinessRS.
            </p>
          </div>

          <div className="p-4 bg-indigo-50/60 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900/50 rounded-xl space-y-2">
            <h3 className="font-bold text-sm text-indigo-900 dark:text-indigo-300">
              2) Stakeholder Requirements Specification (StakeholderRS)
            </h3>
            <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              The stakeholder needs are transformed into a set of stakeholder requirements which are captured in StakeholderRS. A StakeholderRS should be specified by the Business Analyst or Requirements Engineer (who is responsible for collecting, analyzing, clarifying, negotiating, documenting and structuring stakeholder requirements) with active participation of stakeholders from the business operational level of the acquirer.
            </p>
          </div>

          <div className="p-4 bg-emerald-50/60 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-900/50 rounded-xl space-y-2">
            <h3 className="font-bold text-sm text-emerald-900 dark:text-emerald-300">
              3) System Requirements Specification (SystemRS)
            </h3>
            <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              Defines the system's overall requirements, including hardware, internal software, interfaces, functional and non-functional requirements ensuring it meets the stakeholder requirements. A SystemRS should be specified by the System Engineer who is responsible for breaking down, refining, and assigning stakeholder requirements (which are usually high-level) to the various components of the system (including software, hardware, manual operations, and so on) to ensure the integrity and consistency of the overall solution.
            </p>
          </div>

          <div className="p-4 bg-rose-50/60 dark:bg-rose-950/40 border border-rose-100 dark:border-rose-900/50 rounded-xl space-y-2">
            <h3 className="font-bold text-sm text-rose-900 dark:text-rose-300">
              4) Software Requirements Specification (SoftwareRS)
            </h3>
            <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              Details the specific interfaces, functional and non-functional requirements for the software that controls and manages the system. A SoftwareRS should be specified by the Software Engineer who is responsible for further refining and specifying the portions of the system requirements assigned to the software to provide precise inputs for software design, implementation, and testing.
            </p>
          </div>
        </div>
      </section>

      {/* Figure I */}
      <section className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl p-6 text-center space-y-4">
        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          Figure I: Overview of the 4 requirement specifications
        </h3>
        <div className="flex justify-center bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-700 shadow-2xs overflow-hidden">
          <img 
            src="/assets/template_figures/figure_1.png" 
            alt="Figure I: Overview of the 4 requirement specifications" 
            className="max-w-full h-auto max-h-[380px] object-contain rounded-lg"
          />
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-2xl mx-auto">
          Illustrates the multi-tier hierarchy: Acquirer (Business Management) &rarr; Business Operational (Stakeholders) &rarr; Systems Engineering &rarr; Software Engineering.
        </p>
      </section>

      {/* Scope in Business Context */}
      <section className="space-y-4">
        <p>
          Figure II below shows the relationships between four levels of requirements. These requirements are captured in different requirement specifications as explained next. The business requirements of the stakeholders from the business management levels are captured in BusinessRS. Stakeholder requirements of the stakeholders from the business operational levels are captured in StakeholderRS. Business and stakeholder requirements are translated into system (and software) requirements captured in SystemRS. This template suggests capturing the requirements for the software that handles the control and management of the system separately in SoftwareRS.
        </p>

        {/* Figure II */}
        <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl p-6 text-center space-y-4">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Figure II: “Example of requirements scope in a business context”
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 -mt-2">
            (extracted from ISO/IEC/IEEE 29148:2018 (ISO/IEC/IEEE, 2018))
          </p>
          <div className="flex justify-center bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-700 shadow-2xs overflow-hidden">
            <img 
              src="/assets/template_figures/figure_2.png" 
              alt="Figure II: Example of requirements scope in a business context" 
              className="max-w-full h-auto max-h-[380px] object-contain rounded-lg"
            />
          </div>
        </div>
      </section>

      {/* How to use the template */}
      <section className="space-y-4 pt-2">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
          <span className="w-1.5 h-4 bg-blue-600 rounded-full"></span>
          How to use the template:
        </h2>

        <div className="space-y-4">
          <div className="p-4 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl space-y-2">
            <p className="font-bold text-slate-900 dark:text-slate-100">1. Modular &amp; Adaptable Guidelines</p>
            <p className="text-slate-600 dark:text-slate-300">
              This template serves as a guide. The users of this template can decide which of the 4 requirement specifications and which of their sections to include based on their organization’s policies on requirement specification. They can also organize the content of the requirement specifications (including sequence and section structure) based on their project's information management policies.
            </p>
          </div>

          <div className="p-4 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl space-y-2">
            <p className="font-bold text-slate-900 dark:text-slate-100">2. Instruction Placeholders</p>
            <p className="text-slate-600 dark:text-slate-300">
              In the template, sentences or paragraphs enclosed by &lt;&gt; are instructions that can be removed or replaced.
            </p>
          </div>

          <div className="p-4 bg-blue-50/50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/60 rounded-xl space-y-3">
            <p className="font-bold text-blue-950 dark:text-blue-200">
              3. For single-system, the 4 requirement specifications can be done in the following sequence with backtracking (for refinement) where applicable:
            </p>
            <ul className="list-disc list-inside space-y-1.5 text-slate-700 dark:text-slate-300 pl-2">
              <li><strong>Step 1</strong> - Business Requirements Specification (BusinessRS).</li>
              <li><strong>Step 2</strong> - Stakeholder Requirements Specification (StakeholderRS).</li>
              <li><strong>Step 3</strong> - System Requirements Specification (SystemRS).</li>
              <li><strong>Step 4</strong> - Software Requirements Specification (SoftwareRS).</li>
            </ul>
          </div>

          <div className="p-4 bg-purple-50/50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-900/60 rounded-xl space-y-3">
            <p className="font-bold text-purple-950 dark:text-purple-200">
              4. For system with multiple sub-systems, the 4 requirement specifications can be done in the following sequence with backtracking (for refinement) where applicable:
            </p>
            <ul className="list-disc list-inside space-y-1.5 text-slate-700 dark:text-slate-300 pl-2">
              <li><strong>Step 1</strong> - Business Requirements Specification (BusinessRS).</li>
              <li><strong>Step 2</strong> - Stakeholder Requirements Specification (StakeholderRS).</li>
              <li><strong>Step 3</strong> - System Requirements Specification (SystemRS) for the overall system.</li>
              <li><strong>Step 4</strong> - Software Requirements Specification (SoftwareRS) for the overall system.</li>
              <li className="pt-1 text-purple-900 dark:text-purple-300 font-medium">
                Repeat Step 5 and Step 6 for each sub-system-i, where i is 1 to n, and n is the total number of sub-systems:
              </li>
              <li className="pl-4"><strong>Step 5</strong> - System Requirements Specification (SystemRS) for sub-system-i.</li>
              <li className="pl-4"><strong>Step 6</strong> - Software Requirements Specification (SoftwareRS) for sub-system-i.</li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// SECTION 3: APPENDIX A
// ─────────────────────────────────────────────────────────────────────────────
function AppendixAContent({ onCopy, copiedSnippet }) {
  return (
    <div className="space-y-8 max-w-4xl text-slate-800 dark:text-slate-200 text-sm leading-relaxed">
      <div className="border-b border-slate-100 dark:border-slate-800 pb-5">
        <div className="inline-flex items-center gap-2 px-2.5 py-1 bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 rounded-lg text-xs font-bold mb-2">
          <PenTool className="w-3.5 h-3.5" />
          Requirements Syntax &amp; Patterns
        </div>
        <h1 className="text-2xl md:text-3xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
          Appendix A: Requirements Construct
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Standardized syntax, ISO/IEC/IEEE 29148 keywords, Rupp's boilerplate, and EARS sentence templates.
        </p>
      </div>

      <div className="bg-amber-50/60 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-900/50 rounded-2xl p-5 text-amber-950 dark:text-amber-200 space-y-2">
        <p className="leading-relaxed">
          Since project members interpret requirements differently due to their different knowledge, social background, and experience, using natural language for writing requirements often leads to misunderstandings. The following provides some information to address this issue.
        </p>
        <p className="font-semibold">
          A requirement (regardless of whether it is a stakeholder requirement, system requirement, system element requirement or software requirement) should be well-formed.
        </p>
      </div>

      {/* ISO Excerpt */}
      <section className="space-y-4">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
          <span className="w-1.5 h-4 bg-blue-600 rounded-full"></span>
          1) ISO/IEC/IEEE 29148:2018 Sub-clause 5.2.4 Guidelines
        </h2>
        <p>
          Sub-clause 5.2.4 of ISO/IEC/IEEE 29148:2018 provides information on how to write well-formed requirements. The following is an excerpt from ISO/IEC/IEEE 29148:2018 that explains what requirement is, and the keywords and terms that signal the presence of a requirement (ISO/IEC/IEEE, 2018).
        </p>

        {/* Table A.1 Box */}
        <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-3">
            <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100">
              Table A.1: Excerpt from ISO/IEC/IEEE 29148:2018 (ISO/IEC/IEEE, 2018)
            </h3>
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700">
              Standard Norm
            </span>
          </div>

          <p className="leading-relaxed text-slate-700 dark:text-slate-300">
            A requirement is a statement that translates or expresses a need and its associated constraints and conditions. A requirement can be written in the form of a natural language or some other form of language. If expressed in the form of a natural language, the statement should include a subject and a verb, together with other elements necessary to adequately express the information content of the requirement. A requirement shall state the subject of the requirement (e.g., the system, the software, etc.), what shall be done (e.g., operate at a power level, provide a field for) or a constraint on the system.
          </p>

          <p className="font-semibold text-slate-900 dark:text-slate-100">
            It is important to agree in advance on the specific keywords and terms that signal the presence of a requirement. A common approach is to stipulate the following:
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
            <div className="p-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl">
              <span className="inline-block px-2 py-0.5 bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 font-mono font-bold text-xs rounded mb-1 border border-emerald-200 dark:border-emerald-800/60">
                shall
              </span>
              <p className="text-xs text-slate-700 dark:text-slate-300">
                <strong>Requirements</strong> are mandatory binding provisions and use <strong>'shall'</strong>.
              </p>
            </div>

            <div className="p-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl">
              <span className="inline-block px-2 py-0.5 bg-slate-100 dark:bg-slate-700 text-slate-800 dark:text-slate-200 font-mono font-bold text-xs rounded mb-1 border border-slate-200 dark:border-slate-600">
                are / is / was
              </span>
              <p className="text-xs text-slate-700 dark:text-slate-300">
                <strong>Non-requirements</strong>, such as descriptive text, use verbs such as ‘are’, ‘is’, and ‘was’. It is best to avoid using the term ‘must’, due to potential misinterpretation as a requirement.
              </p>
            </div>

            <div className="p-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl">
              <span className="inline-block px-2 py-0.5 bg-blue-100 dark:bg-blue-950/70 text-blue-800 dark:text-blue-300 font-mono font-bold text-xs rounded mb-1 border border-blue-200 dark:border-blue-800/60">
                will
              </span>
              <p className="text-xs text-slate-700 dark:text-slate-300">
                Statements of fact, futurity, or a declaration of purpose are non-mandatory, non-binding provisions and use <strong>'will'</strong>. 'Will' can also be used to establish context or limitations of use.
              </p>
            </div>

            <div className="p-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl">
              <span className="inline-block px-2 py-0.5 bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 font-mono font-bold text-xs rounded mb-1 border border-amber-200 dark:border-amber-800/60">
                should
              </span>
              <p className="text-xs text-slate-700 dark:text-slate-300">
                Preferences or goals are desired, non-mandatory, non-binding provisions and use <strong>'should'</strong>. They are not requirements.
              </p>
            </div>

            <div className="p-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl">
              <span className="inline-block px-2 py-0.5 bg-purple-100 dark:bg-purple-950/70 text-purple-800 dark:text-purple-300 font-mono font-bold text-xs rounded mb-1 border border-purple-200 dark:border-purple-800/60">
                may
              </span>
              <p className="text-xs text-slate-700 dark:text-slate-300">
                Suggestions or allowances are non-mandatory, non-binding provisions and use <strong>'may'</strong>.
              </p>
            </div>

            <div className="p-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl space-y-1">
              <span className="inline-block px-2 py-0.5 bg-rose-100 dark:bg-rose-950/70 text-rose-800 dark:text-rose-300 font-mono font-bold text-xs rounded mb-1 border border-rose-200 dark:border-rose-800/60">
                Style &amp; Voice Rules
              </span>
              <ul className="text-xs text-slate-700 dark:text-slate-300 list-disc list-inside space-y-0.5">
                <li>Use positive statements; avoid negative requirements such as <em>‘shall not’</em>.</li>
                <li>Use active voice; avoid passive voice such as <em>’it is required that’</em>.</li>
                <li>Avoid vague phrases such as <em>‘shall be able to’</em>.</li>
              </ul>
            </div>
          </div>
        </div>

        {/* Figure A.1 */}
        <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl p-6 text-center space-y-4">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Figure A.1: Examples of functional requirements syntax (ISO/IEC/IEEE, 2018)
          </h3>
          <div className="flex justify-center bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-700 shadow-2xs overflow-hidden">
            <img 
              src="/assets/template_figures/figure_a_1.png" 
              alt="Figure A.1: Examples of functional requirements syntax" 
              className="max-w-full h-auto max-h-[300px] object-contain rounded-lg"
            />
          </div>
        </div>
      </section>

      {/* Section 2: Requirements Boilerplates */}
      <section className="space-y-6 pt-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <span className="w-1.5 h-4 bg-blue-600 rounded-full"></span>
            2) Requirements Boilerplates: Rupp's and EARS
          </h2>
          <p className="text-slate-600 dark:text-slate-300 mt-1">
            In addition to the above guidelines provided by ISO/IEC/IEEE 29148:2018, there are requirements boilerplates that can be used to construct the sentences of requirements. Two boilerplates are given below, together with examples of requirements written using the boilerplates: Rupp's boilerplate (Pohl &amp; Rupp, 2016) and the EARS (Easy Approach to Requirements Syntax) boilerplate (Mavin et al., 2009).
          </p>
        </div>

        {/* Rupp's Boilerplate */}
        <div className="space-y-4">
          <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl p-6 text-center space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Figure A.2: Rupp's boilerplate model (Pohl &amp; Rupp, 2016)
            </h3>
            <div className="flex justify-center bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-700 shadow-2xs overflow-hidden">
              <img 
                src="/assets/template_figures/figure_a_2.png" 
                alt="Figure A.2: Rupp's boilerplate model" 
                className="max-w-full h-auto max-h-[300px] object-contain rounded-lg"
              />
            </div>
          </div>

          <div className="overflow-hidden border border-slate-200 dark:border-slate-700 rounded-2xl bg-white dark:bg-slate-800 shadow-2xs">
            <div className="bg-slate-50 dark:bg-slate-800 px-5 py-3 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
              <span className="font-bold text-sm text-slate-900 dark:text-slate-100">Rupp's Boilerplate Templates &amp; Examples</span>
              <span className="text-xs text-slate-500 dark:text-slate-400">Pohl &amp; Rupp (2016)</span>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100/75 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-bold">
                <tr>
                  <th className="p-3.5 w-1/2">Rupp's Boilerplate Pattern</th>
                  <th className="p-3.5 w-1/2">Humanoid Example</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700 text-slate-700 dark:text-slate-300">
                <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                  <td className="p-3.5 font-mono text-blue-900 dark:text-blue-300 font-semibold bg-blue-50/30 dark:bg-blue-950/30">
                    THE &lt;system name&gt; SHALL &lt;process&gt;&lt;object&gt;
                  </td>
                  <td className="p-3.5 text-slate-800 dark:text-slate-200">
                    The humanoid robot shall prevent colliding with obstacles.
                  </td>
                </tr>
                <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                  <td className="p-3.5 font-mono text-blue-900 dark:text-blue-300 font-semibold bg-blue-50/30 dark:bg-blue-950/30">
                    THE &lt;system name&gt; SHALL provide &lt;whom?&gt; WITH THE ABILITY TO &lt;process&gt;&lt;object&gt;
                  </td>
                  <td className="p-3.5 text-slate-800 dark:text-slate-200">
                    The humanoid robot shall provide the maintenance team with the ability to access detailed diagnostic reports.
                  </td>
                </tr>
                <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                  <td className="p-3.5 font-mono text-blue-900 dark:text-blue-300 font-semibold bg-blue-50/30 dark:bg-blue-950/30">
                    THE &lt;system name&gt; SHALL BE ABLE TO &lt;process&gt;&lt;object&gt;
                  </td>
                  <td className="p-3.5 text-slate-800 dark:text-slate-200">
                    The humanoid robot shall be able to detect and navigate around obstacles autonomously.
                  </td>
                </tr>
              </tbody>
            </table>
            <div className="p-3 bg-slate-50 dark:bg-slate-800 border-t border-slate-100 dark:border-slate-700 text-[11px] text-slate-500 dark:text-slate-400 italic">
              Refer to Table A.1 on the meanings of using the word “should” and “will”.
            </div>
          </div>
        </div>

        {/* EARS Boilerplate */}
        <div className="space-y-4 pt-2">
          <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl p-6 text-center space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Figure A.3: EARS boilerplate model (Mavin et al., 2009)
            </h3>
            <div className="flex justify-center bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-700 shadow-2xs overflow-hidden">
              <img 
                src="/assets/template_figures/figure_a_3.png" 
                alt="Figure A.3: EARS boilerplate model" 
                className="max-w-full h-auto max-h-[300px] object-contain rounded-lg"
              />
            </div>
          </div>

          <div className="overflow-hidden border border-slate-200 dark:border-slate-700 rounded-2xl bg-white dark:bg-slate-800 shadow-2xs">
            <div className="bg-slate-50 dark:bg-slate-800 px-5 py-3 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
              <span className="font-bold text-sm text-slate-900 dark:text-slate-100">EARS (Easy Approach to Requirements Syntax)</span>
              <span className="text-xs text-slate-500 dark:text-slate-400">Mavin et al. (2009)</span>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100/75 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-bold">
                <tr>
                  <th className="p-3.5 w-1/2">EARS Pattern</th>
                  <th className="p-3.5 w-1/2">Humanoid Example</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700 text-slate-700 dark:text-slate-300">
                <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                  <td className="p-3.5 font-mono text-indigo-900 dark:text-indigo-300 font-semibold bg-indigo-50/30 dark:bg-indigo-950/30">
                    The &lt;system name&gt; SHALL &lt;system response&gt;.
                  </td>
                  <td className="p-3.5 text-slate-800 dark:text-slate-200">
                    The control system shall prevent engine overspeed.
                  </td>
                </tr>
                <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                  <td className="p-3.5 font-mono text-indigo-900 dark:text-indigo-300 font-semibold bg-indigo-50/30 dark:bg-indigo-950/30">
                    WHEN &lt;Optional Precondition&gt; &lt;trigger&gt; THE &lt;system name&gt; SHALL &lt;system response&gt;
                  </td>
                  <td className="p-3.5 text-slate-800 dark:text-slate-200">
                    When the robot detects an obstacle, the control system shall initiate an emergency stop.
                  </td>
                </tr>
                <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                  <td className="p-3.5 font-mono text-indigo-900 dark:text-indigo-300 font-semibold bg-indigo-50/30 dark:bg-indigo-950/30">
                    IF &lt;Optional Precondition&gt; &lt;trigger&gt; Then THE &lt;system name&gt; SHALL &lt;system response&gt;
                  </td>
                  <td className="p-3.5 text-slate-800 dark:text-slate-200">
                    If the robot's battery level falls below 20% then the control system shall initiate a return-to-charging-station sequence.
                  </td>
                </tr>
                <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                  <td className="p-3.5 font-mono text-indigo-900 dark:text-indigo-300 font-semibold bg-indigo-50/30 dark:bg-indigo-950/30">
                    WHILE &lt;in a specific state&gt; THE &lt;system name&gt; SHALL &lt;system response&gt;
                  </td>
                  <td className="p-3.5 text-slate-800 dark:text-slate-200">
                    While the robot is operating, the control system shall ensure that the robot's joints do not exceed their maximum torque limits.
                  </td>
                </tr>
                <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                  <td className="p-3.5 font-mono text-indigo-900 dark:text-indigo-300 font-semibold bg-indigo-50/30 dark:bg-indigo-950/30">
                    WHERE &lt;feature is included&gt; THE &lt;system name&gt; SHALL &lt;system response&gt;
                  </td>
                  <td className="p-3.5 text-slate-800 dark:text-slate-200">
                    Where the robot's task involves handling hazardous materials, the control system shall activate safety protocols before operation.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// SECTION 4: APPENDIX B
// ─────────────────────────────────────────────────────────────────────────────
function AppendixBContent() {
  return (
    <div className="space-y-8 max-w-4xl text-slate-800 dark:text-slate-200 text-sm leading-relaxed">
      <div className="border-b border-slate-100 dark:border-slate-800 pb-5">
        <div className="inline-flex items-center gap-2 px-2.5 py-1 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 rounded-lg text-xs font-bold mb-2">
          <ShieldCheck className="w-3.5 h-3.5" />
          Verification &amp; Validation Standards
        </div>
        <h1 className="text-2xl md:text-3xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
          Appendix B: Verification and Validation (V&amp;V)
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          IEEE Std 1012-2024 formal definitions, domain audit criteria, and ISO 13482 safety methods.
        </p>
      </div>

      {/* IEEE 1012-2024 Formal Definitions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl p-6 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-2.5">
            <h2 className="font-bold text-base text-slate-900 dark:text-slate-100">Verification</h2>
            <span className="text-[11px] font-mono font-semibold px-2 py-0.5 bg-blue-100 dark:bg-blue-950/70 text-blue-800 dark:text-blue-300 rounded border border-blue-200 dark:border-blue-800/60">
              IEEE Std 1012-2024
            </span>
          </div>
          <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
            <strong>(A)</strong> The process of evaluating a system or component to determine whether the products of a given development phase satisfy the conditions imposed at the start of that phase.
          </p>
          <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
            <strong>(B)</strong> The process of providing objective evidence that the system, software, or hardware and its associated products conform to requirements (e.g., for correctness, completeness, consistency, and accuracy) for all life cycle activities during each life cycle process (acquisition, supply, development, operation, and maintenance); satisfy standards, practices, and conventions during life cycle processes; and successfully complete each life cycle activity and satisfy all the criteria for initiating succeeding life cycle activities.
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 italic pt-1">
            Verification of interim work products is essential for proper understanding and assessment of the life cycle phase product(s). (IEEE, 2025)
          </p>
        </div>

        <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl p-6 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-2.5">
            <h2 className="font-bold text-base text-slate-900 dark:text-slate-100">Validation</h2>
            <span className="text-[11px] font-mono font-semibold px-2 py-0.5 bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 rounded border border-emerald-200 dark:border-emerald-800/60">
              IEEE Std 1012-2024
            </span>
          </div>
          <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
            <strong>(A)</strong> The process of providing evidence that the system, software, or hardware and its associated products satisfy requirements allocated to it at the end of each life cycle activity, solve the right problem (e.g., correctly model physical laws, implement business rules, and use the proper system assumptions), and satisfy intended use and user needs.
          </p>
          <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
            <strong>(B)</strong> Confirmation, through the provision of objective evidence, that the requirements for a specific intended use or application have been fulfilled. (IEEE, 2025)
          </p>
          <div className="p-3 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 mt-2">
            The verification and validation (V&amp;V) processes determine whether development products conform to activity requirements and satisfy intended use. This determination includes analysis, evaluation, review, inspection, assessment, and testing.
          </div>
        </div>
      </div>

      {/* Subsections B.1 to B.5 */}
      <section className="space-y-4">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
          <span className="w-1.5 h-4 bg-blue-600 rounded-full"></span>
          B.1. Verification and Validation (V&amp;V) Methods
        </h2>
        <p>
          Refer to IEEE Std 1012-2024 (IEEE, 2025) for types of V&amp;V methods / tasks (such as critical analysis, hazard analysis, algorithm analysis, cost analysis, inspection, etc.). Refer to B.6 below for V&amp;V methods for safety requirements.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          {/* B.2 */}
          <div className="p-5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xs space-y-2.5">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 bg-blue-100 dark:bg-blue-950/70 text-blue-800 dark:text-blue-300 font-bold text-xs rounded border border-blue-200 dark:border-blue-800/60">B.2</span>
              <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100">Stakeholder Needs and Requirements Definition V&amp;V</h3>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              The purpose of Stakeholder Needs and Requirements Definition V&amp;V is to assess whether stakeholder requirements:
            </p>
            <ul className="text-xs text-slate-700 dark:text-slate-300 list-disc list-inside space-y-1 pl-1">
              <li><strong>a)</strong> Specify required characteristics and context of use of services and operational concepts.</li>
              <li><strong>b)</strong> Define all constraints on a system solution.</li>
              <li><strong>c)</strong> Are traceable to originating stakeholders.</li>
              <li><strong>d)</strong> Are complete, unambiguous, correct, and accurate.</li>
              <li><strong>e)</strong> Can be validated by measurable analyses or tests.</li>
            </ul>
          </div>

          {/* B.3 */}
          <div className="p-5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xs space-y-2.5">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 bg-indigo-100 dark:bg-indigo-950/70 text-indigo-800 dark:text-indigo-300 font-bold text-xs rounded border border-indigo-200 dark:border-indigo-800/60">B.3</span>
              <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100">System Requirements Definition V&amp;V</h3>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              The purpose of System Requirements Definition V&amp;V is to assess whether system requirements:
            </p>
            <ul className="text-xs text-slate-700 dark:text-slate-300 list-disc list-inside space-y-1 pl-1">
              <li><strong>a)</strong> Specify all required characteristics, attributes, functional, performance, interface, qualification, safety, security, and human factors requirements.</li>
              <li><strong>b)</strong> Specify constraints affecting architecture and realization.</li>
              <li><strong>c)</strong> Are unique, complete, unambiguous, consistent, implementable, and verifiable.</li>
              <li><strong>d)</strong> Are traceable to stakeholder requirements.</li>
              <li><strong>e)</strong> Provide a basis for verifying that each system requirement can be satisfied.</li>
            </ul>
          </div>

          {/* B.4 */}
          <div className="p-5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xs space-y-2.5">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 font-bold text-xs rounded border border-amber-200 dark:border-amber-800/60">B.4</span>
              <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100">Hardware Requirements Analysis V&amp;V</h3>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              The purpose of Hardware Requirements Definition V&amp;V is to assess whether hardware requirements:
            </p>
            <ul className="text-xs text-slate-700 dark:text-slate-300 list-disc list-inside space-y-1 pl-1">
              <li><strong>a)</strong> Specify all required characteristics, attributes, functional, performance, interface, qualification, safety, and security requirements.</li>
              <li><strong>b)</strong> Specify constraints affecting hardware architecture and physical realization.</li>
              <li><strong>c)</strong> Are unique, complete, unambiguous, consistent, implementable, and verifiable.</li>
              <li><strong>d)</strong> Are traceable to stakeholder requirements.</li>
              <li><strong>e)</strong> Provide a basis for verifying that each hardware requirement can be satisfied.</li>
            </ul>
          </div>

          {/* B.5 */}
          <div className="p-5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xs space-y-2.5">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 bg-rose-100 dark:bg-rose-950/70 text-rose-800 dark:text-rose-300 font-bold text-xs rounded border border-rose-200 dark:border-rose-800/60">B.5</span>
              <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100">Software Requirements Analysis V&amp;V</h3>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              The purpose of Software Requirements Definition V&amp;V is to assess whether software requirements:
            </p>
            <ul className="text-xs text-slate-700 dark:text-slate-300 list-disc list-inside space-y-1 pl-1">
              <li><strong>a)</strong> Specify all required characteristics, attributes, functional, performance, interface, qualification, safety, security, and user documentation.</li>
              <li><strong>b)</strong> Specify constraints affecting software architecture and realization.</li>
              <li><strong>c)</strong> Are unique, complete, unambiguous, consistent, implementable, and verifiable.</li>
              <li><strong>d)</strong> Are traceable to stakeholder requirements.</li>
              <li><strong>e)</strong> Provide a basis for verifying that each software requirement can be satisfied.</li>
            </ul>
          </div>
        </div>
      </section>

      {/* Table B.6: Safety Requirements V&V */}
      <section className="space-y-4 pt-2">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <span className="w-1.5 h-4 bg-emerald-600 rounded-full"></span>
              B.6. V&amp;V Methods for Safety Requirement
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              For safety requirements, the following V&amp;V methods proposed in ISO 13482:2014 (ISO, 2014) can be used:
            </p>
          </div>
          <span className="text-xs font-bold px-2.5 py-1 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 rounded-lg border border-emerald-200 dark:border-emerald-800/60">
            ISO 13482:2014
          </span>
        </div>

        <div className="overflow-hidden border border-slate-200 dark:border-slate-700 rounded-2xl bg-white dark:bg-slate-800 shadow-2xs">
          <div className="bg-slate-50 dark:bg-slate-800 px-5 py-3 border-b border-slate-200 dark:border-slate-700">
            <span className="font-bold text-sm text-slate-900 dark:text-slate-100">
              Table B.6. The V&amp;V methods proposed in ISO 13482:2014 (ISO, 2014)
            </span>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100/75 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-bold">
              <tr>
                <th className="p-3.5 w-1/4">Method</th>
                <th className="p-3.5 w-1/2">Description</th>
                <th className="p-3.5 w-1/4">Focus</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700 text-slate-700 dark:text-slate-300">
              <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                <td className="p-3.5 font-semibold text-slate-900 dark:text-slate-100">A: Inspection</td>
                <td className="p-3.5 text-slate-700 dark:text-slate-300">Visual or acoustic inspection when not in operation without specialized equipment.</td>
                <td className="p-3.5 font-medium text-emerald-800 dark:text-emerald-300 bg-emerald-50/20 dark:bg-emerald-950/30">Appearance, unusual sounds</td>
              </tr>
              <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                <td className="p-3.5 font-semibold text-slate-900 dark:text-slate-100">B: Practical tests</td>
                <td className="p-3.5 text-slate-700 dark:text-slate-300">Testing under normal and abnormal conditions, including functional, cyclic, and performance tests.</td>
                <td className="p-3.5 font-medium text-emerald-800 dark:text-emerald-300 bg-emerald-50/20 dark:bg-emerald-950/30">Functionality, durability, performance</td>
              </tr>
              <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                <td className="p-3.5 font-semibold text-slate-900 dark:text-slate-100">C: Measurement</td>
                <td className="p-3.5 text-slate-700 dark:text-slate-300">Comparing actual values to specified limits.</td>
                <td className="p-3.5 font-medium text-emerald-800 dark:text-emerald-300 bg-emerald-50/20 dark:bg-emerald-950/30">Parameter accuracy</td>
              </tr>
              <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                <td className="p-3.5 font-semibold text-slate-900 dark:text-slate-100">D: Observation during operation</td>
                <td className="p-3.5 text-slate-700 dark:text-slate-300">Inspecting functions during operation under various conditions, including rated payloads, overload, and impact.</td>
                <td className="p-3.5 font-medium text-emerald-800 dark:text-emerald-300 bg-emerald-50/20 dark:bg-emerald-950/30">Functionality, load capacity, impact resistance</td>
              </tr>
              <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                <td className="p-3.5 font-semibold text-slate-900 dark:text-slate-100">E: Examination of circuit diagrams</td>
                <td className="p-3.5 text-slate-700 dark:text-slate-300">Review of circuit diagram design and specifications.</td>
                <td className="p-3.5 font-medium text-emerald-800 dark:text-emerald-300 bg-emerald-50/20 dark:bg-emerald-950/30">Circuit design rationality</td>
              </tr>
              <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                <td className="p-3.5 font-semibold text-slate-900 dark:text-slate-100">F: Examination of software</td>
                <td className="p-3.5 text-slate-700 dark:text-slate-300">Review of software code design and specifications.</td>
                <td className="p-3.5 font-medium text-emerald-800 dark:text-emerald-300 bg-emerald-50/20 dark:bg-emerald-950/30">Software design quality</td>
              </tr>
              <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                <td className="p-3.5 font-semibold text-slate-900 dark:text-slate-100">G: Review of task-based risk assessment</td>
                <td className="p-3.5 text-slate-700 dark:text-slate-300">Review of risk analysis, estimation, and documentation.</td>
                <td className="p-3.5 font-medium text-emerald-800 dark:text-emerald-300 bg-emerald-50/20 dark:bg-emerald-950/30">Comprehensiveness of risk assessment</td>
              </tr>
              <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                <td className="p-3.5 font-semibold text-slate-900 dark:text-slate-100">H: Examination of layout drawings</td>
                <td className="p-3.5 text-slate-700 dark:text-slate-300">Review of layout drawings and relevant documents.</td>
                <td className="p-3.5 font-medium text-emerald-800 dark:text-emerald-300 bg-emerald-50/20 dark:bg-emerald-950/30">Layout design rationality</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export function TemplateHandbookModal({ isOpen, onClose, initialSection = 'about' }) {
  if (!isOpen) return null;
  return createPortal(
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-3 md:p-6 animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 rounded-[24px] max-w-6xl w-full max-h-[92vh] shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden animate-in zoom-in-95 duration-150 relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 z-30 text-slate-400 hover:text-slate-700 dark:hover:text-white p-2 rounded-xl bg-slate-100/80 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 transition cursor-pointer shadow-xs"
          title="Close Handbook"
        >
          <X className="w-5 h-5" />
        </button>
        <div className="flex-1 overflow-y-auto">
          <TemplateHandbook initialSection={initialSection} onClose={onClose} />
        </div>
      </div>
    </div>,
    document.body
  );
}

