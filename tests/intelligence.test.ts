import { describe, expect, it } from 'vitest';
import { analyzeRequest } from '../src/engine/analyze';
import { extractRequirements } from '../src/engine/extraction';
import { requirementDisposition } from '../src/engine/classification';
import { createChecklist } from '../src/services/brief';
import type { Requirement, RequirementDisposition } from '../src/types';

/**
 * Round 4 regression suite — every failure reported through independent
 * real-world testing, plus the Module 3/5 worked examples. These tests are
 * the contract for the requirement-intelligence upgrades.
 */
describe('Module 1 — reported extraction failures', () => {
  it('1. "Admins need inventory management" is extracted with the role as stakeholder', () => {
    const a = analyzeRequest('Admins need inventory management.');
    const req = a.requirements.find(r => /inventory management/i.test(r.text));
    expect(req).toBeDefined();
    expect(req!.category).toBe('features');
    expect(req!.stakeholder).toBe('Admins');
    expect(req!.status).toBe('confirmed');
    expect(requirementDisposition(req!)).toBe('mandatory');
    const admins = (a.stakeholders ?? []).find(s => s.name.toLowerCase() === 'admins');
    expect(admins).toBeDefined();
    expect(admins!.responsibilities.some(r => /inventory management/i.test(r.task))).toBe(true);
    /* No permission may be assumed from a mere need statement. */
    expect(admins!.permissions).toHaveLength(0);
  });

  it('2. "For now only cash on delivery is required" is a commercial constraint, not a feature', () => {
    const a = analyzeRequest('For now only cash on delivery is required.');
    const commercial = a.requirements.filter(r => r.category === 'commercial');
    expect(commercial).toHaveLength(1);
    expect(commercial[0].text).toContain('only');
    expect(commercial[0].text).toContain('cash on delivery');
    expect(requirementDisposition(commercial[0])).toBe('mandatory');
    expect(a.requirements.some(r => r.category === 'features')).toBe(false);
  });

  it('3. "We might add online payments later" is a deferred possibility', () => {
    const a = analyzeRequest('We might add online payments later.');
    const deferred = a.requirements.find(r => r.deferred === true);
    expect(deferred).toBeDefined();
    expect(deferred!.text).toContain('online payments');
    expect(requirementDisposition(deferred!)).toBe('deferred');
    expect(deferred!.status).toBe('unclear');
    expect(a.requirements.some(r =>
      r.category === 'features' && r.status === 'confirmed' && /online payments/i.test(r.text)
    )).toBe(false);
    /* Deferred work never enters the mandatory checklist. */
    expect(createChecklist(a).some(t => /online payments/i.test(t.title))).toBe(false);
  });

  it('4. "We haven\'t decided who will write descriptions" is an unresolved responsibility with a question', () => {
    const a = analyzeRequest("We haven't decided who will write descriptions.");
    const unresolved = (a.responsibilities ?? []).filter(r => r.status === 'unresolved');
    expect(unresolved.some(r => /write descriptions/i.test(r.task))).toBe(true);
    expect(unresolved[0].owner).toBeNull();
    const question = a.questions.find(q => q.kind === 'undecided');
    expect(question).toBeDefined();
    expect(question!.text).toMatch(/who will write descriptions/i);
  });

  it('5. Customers and administrators are recognized as explicit stakeholders', () => {
    const a = analyzeRequest('Customers and administrators are explicit stakeholders.');
    const names = (a.stakeholders ?? []).map(s => s.name.toLowerCase());
    expect(names).toContain('customers');
    expect(names.some(n => n.includes('administrator'))).toBe(true);
    for (const s of a.stakeholders ?? []) {
      expect(s.permissions).toHaveLength(0);
      expect(s.responsibilities).toHaveLength(0);
    }
  });

  it('6. "Hosting included in the budget" is commercial, never a feature', () => {
    for (const text of ['Hosting included in the budget.', 'Include hosting in the budget.']) {
      const reqs = extractRequirements(text);
      expect(reqs.some(r => r.category === 'commercial'), text).toBe(true);
      expect(reqs.some(r => r.category === 'features'), text).toBe(false);
      expect(reqs.some(r => r.category === 'pages'), text).toBe(false);
      expect(reqs.some(r => r.category === 'functional'), text).toBe(false);
    }
  });

  it('7. A bare deadline is a timeline, not a deliverable', () => {
    for (const text of ['Deadline is June 1.', 'Deliver by June 1.']) {
      const reqs = extractRequirements(text);
      expect(reqs.some(r => r.category === 'timeline'), text).toBe(true);
      expect(reqs.some(r => r.category === 'deliverables'), text).toBe(false);
    }
    /* Real deliverables keep working. */
    expect(extractRequirements('Deliver print-ready PDF files.')
      .some(r => r.category === 'deliverables')).toBe(true);
  });

  it('8. Operational conditions and approval gates are distinguished', () => {
    const ops = analyzeRequest('Search works while the user is online.');
    const opsReq = ops.requirements.find(r => /search works/i.test(r.text));
    expect(opsReq).toBeDefined();
    expect(opsReq!.conditional).toBe(true);
    expect(opsReq!.conditionKind).toBe('operational');
    expect(opsReq!.condition).toMatch(/while/i);

    const approval = analyzeRequest('The dashboard shows data only after the manager approves the import.');
    const apprReq = approval.requirements.find(r => /dashboard shows/i.test(r.text));
    expect(apprReq).toBeDefined();
    expect(apprReq!.conditional).toBe(true);
    expect(apprReq!.conditionKind).toBe('approval');
    expect(apprReq!.condition).toMatch(/approv/i);
    expect(opsReq!.conditionKind).not.toBe(apprReq!.conditionKind);
  });

  it('9. The same requirement text never appears across duplicate categories', () => {
    const texts = [
      'Create a website with a booking form and a checkout page.',
      'Build a modern and professional website quickly.',
      'Build a booking form. Build a booking form.'
    ];
    for (const text of texts) {
      const reqs = extractRequirements(text);
      /* No normalized text twice in the same category. */
      const perCategory = new Map<string, number>();
      for (const r of reqs) {
        const norm = r.text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
        const key = r.category + '|' + norm;
        perCategory.set(key, (perCategory.get(key) ?? 0) + 1);
      }
      for (const [key, count] of perCategory) {
        expect(count, `${text} → ${key}`).toBe(1);
      }
      /* features/pages/functional never share one text. */
      const trio = ['features', 'pages', 'functional'];
      const seen = new Map<string, string>();
      for (const r of reqs.filter(x => trio.includes(x.category))) {
        const norm = r.text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
        expect(seen.get(norm) ?? r.category, `${text} → "${norm}"`).toBe(r.category);
        seen.set(norm, r.category);
      }
      /* The objective is never duplicated verbatim by the design phrase. */
      const objective = reqs.find(r => r.category === 'objective');
      if (objective) {
        for (const r of reqs.filter(x => x.category === 'design')) {
          expect(r.text).not.toBe(objective.text);
        }
      }
    }
  });

  it('10. Every detected ambiguity produces a corresponding clarification question', () => {
    const a = analyzeRequest('Build a modern and professional website quickly.');
    expect(a.ambiguities.length).toBeGreaterThanOrEqual(2);
    for (const amb of a.ambiguities) {
      const question = a.questions.find(q => q.sourceId === amb.id);
      expect(question, `no question for ambiguity "${amb.phrase}"`).toBeDefined();
      expect(question!.kind).toBe('vague');
    }
    /* When a missing-detail question already covers the topic, the vague
       duplicate is suppressed but a question for the topic still exists. */
    const affordable = analyzeRequest('Make it affordable for a small business.');
    if (affordable.ambiguities.some(x => x.phrase === 'affordable')) {
      expect(affordable.questions.some(q => /budget|price/i.test(q.text))).toBe(true);
    }
  });
});

describe('Module 3 — temporal intelligence', () => {
  const example = 'We might add online payments later, but currently only cash on delivery is required.';

  it('keeps a deferred possibility out of the current commitment', () => {
    const a = analyzeRequest(example);
    const cod = a.requirements.find(r => r.category === 'commercial');
    expect(cod).toBeDefined();
    expect(cod!.text).toContain('cash on delivery');
    expect(requirementDisposition(cod!)).toBe('mandatory');

    const deferred = a.requirements.find(r => r.deferred === true);
    expect(deferred).toBeDefined();
    expect(deferred!.text).toContain('online payments');
    expect(requirementDisposition(deferred!)).toBe('deferred');
    expect(deferred!.status).toBe('unclear');

    const checklist = createChecklist(a);
    expect(checklist.some(t => /online payments/i.test(t.title))).toBe(false);
  });

  it('distinguishes milestones from hard deadlines', () => {
    const reqs = extractRequirements('Full launch by 30 June 2026. The first milestone is due 15/06/2026.');
    const milestone = reqs.find(r => r.milestone === true);
    expect(milestone).toBeDefined();
    expect(milestone!.category).toBe('timeline');
  });

  it('records recurring obligations when explicitly stated', () => {
    const a = analyzeRequest('The system must sync inventory daily.');
    const recurring = a.requirements.find(r => r.recurring === 'daily');
    expect(recurring).toBeDefined();
  });
});

describe('Module 4 — commercial intelligence', () => {
  it('recognizes taxes, maintenance costs and payment schedules', () => {
    expect(extractRequirements('Prices are exclusive of 18% GST.')
      .some(r => r.category === 'commercial')).toBe(true);
    expect(extractRequirements('Annual maintenance costs $600 per month.')
      .some(r => r.category === 'commercial')).toBe(true);
    expect(extractRequirements('Pay in 3 installments.')
      .some(r => r.category === 'commercial')).toBe(true);
  });

  it('never records product pricing as a project budget', () => {
    const reqs = extractRequirements('The product costs $99 per month for each store.');
    expect(reqs.some(r => r.category === 'budget')).toBe(false);
  });
});

describe('Module 5 — responsibility intelligence', () => {
  const example = "Product images will be provided by us, but we haven't decided who will write descriptions.";

  it('separates confirmed provision from unresolved ownership', () => {
    const a = analyzeRequest(example);
    const confirmed = (a.responsibilities ?? []).find(r => r.status === 'confirmed');
    expect(confirmed).toBeDefined();
    expect(confirmed!.task).toContain('Product images');
    expect(confirmed!.owner).toBe('us');

    const unresolved = (a.responsibilities ?? []).find(r => r.status === 'unresolved');
    expect(unresolved).toBeDefined();
    expect(unresolved!.task).toContain('write descriptions');
    expect(unresolved!.owner).toBeNull();

    expect(a.questions.some(q => q.kind === 'undecided' && /write descriptions/i.test(q.text))).toBe(true);
  });

  it('keeps the content requirement to the confirmed half of the sentence', () => {
    const a = analyzeRequest(example);
    const content = a.requirements.find(r => r.category === 'content');
    expect(content).toBeDefined();
    expect(content!.text).toContain('Product images');
    expect(content!.text).not.toContain("haven't decided");
  });

  it('records only stated permissions for a stakeholder', () => {
    const a = analyzeRequest('Managers can approve expenses. Admins need inventory management.');
    const managers = (a.stakeholders ?? []).find(s => s.name.toLowerCase() === 'managers');
    expect(managers).toBeDefined();
    expect(managers!.permissions.length).toBeGreaterThan(0);
    expect(managers!.permissions[0]).toMatch(/approve expenses/i);
    const admins = (a.stakeholders ?? []).find(s => s.name.toLowerCase() === 'admins');
    expect(admins!.permissions).toHaveLength(0);
  });
});

describe('requirement dispositions', () => {
  const base = (over: Partial<Requirement>): Requirement => ({
    id: 'r1',
    text: 'x',
    category: 'features',
    status: 'confirmed',
    explanation: 'e',
    optional: false,
    conditional: false,
    source: 'client',
    ...over
  });

  it('maps all seven dispositions', () => {
    const expected: Array<[Partial<Requirement>, RequirementDisposition]> = [
      [{}, 'mandatory'],
      [{ optional: true }, 'optional'],
      [{ conditional: true }, 'conditional'],
      [{ excluded: true }, 'excluded'],
      [{ deferred: true }, 'deferred'],
      [{ proposed: true }, 'proposed'],
      [{ status: 'unclear' }, 'undecided']
    ];
    for (const [over, disposition] of expected) {
      expect(requirementDisposition(base(over))).toBe(disposition);
    }
  });

  it('recognizes proposed-but-uncommitted additions', () => {
    const reqs = extractRequirements('We could add a blog section.');
    const proposed = reqs.find(r => r.proposed === true);
    expect(proposed).toBeDefined();
    expect(requirementDisposition(proposed!)).toBe('proposed');
    expect(proposed!.status).toBe('unclear');
  });

  it('marks negation-derived constraints as excluded', () => {
    const reqs = extractRequirements('Do not use Magento.');
    const constraint = reqs.find(r => r.category === 'constraints');
    expect(constraint).toBeDefined();
    expect(requirementDisposition(constraint!)).toBe('excluded');
  });
});

describe('Module 2 — stakeholder intelligence', () => {
  it('maps responsibilities to the role that owns them', () => {
    const a = analyzeRequest('Teachers publish lessons. Students submit assignments.');
    const teachers = (a.stakeholders ?? []).find(s => s.name.toLowerCase() === 'teachers');
    const students = (a.stakeholders ?? []).find(s => s.name.toLowerCase() === 'students');
    expect(teachers).toBeDefined();
    expect(students).toBeDefined();
    expect(teachers!.responsibilities.some(r => /publish lessons/i.test(r.task))).toBe(true);
    expect(students!.responsibilities.some(r => /submit assignments/i.test(r.task))).toBe(true);
  });

  it('does not invent permissions or responsibilities that are not mentioned', () => {
    const a = analyzeRequest('The stakeholders are the supplier and the accountant.');
    expect((a.stakeholders ?? []).length).toBeGreaterThanOrEqual(2);
    for (const s of a.stakeholders ?? []) {
      expect(s.permissions).toHaveLength(0);
      expect(s.responsibilities).toHaveLength(0);
    }
  });
});

