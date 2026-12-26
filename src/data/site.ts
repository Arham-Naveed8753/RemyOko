// Everything about the person. Projects live in src/content/projects.
export const site = {
  name: ['Remy', 'Oko'],
  role: 'Independent brand designer',
  email: 'arhamnaveed8753@gmail.com',
  intro: 'I design brands, packaging and apps for companies that would rather be recognised than explained.',
} as const;

export const fullName = site.name.join(' ');

export const brief = {
  needs: ['Brand identity', 'Packaging', 'Website', 'App or product', 'Something else'],
  budgets: ['Not sure yet', 'Under $5,000', '$5,000 to $15,000', 'Over $15,000'],
  timings: ['No fixed date', 'Within a month', 'In 2 to 3 months', 'Later this year'],
  missing: {
    name: 'Add your name.',
    email: 'Add an email I can reply to.',
    text: 'Tell me a little about the project.',
  },
  limits: { name: 100, email: 254, text: 5000 },
} as const;

// x and y say where each thing sits in the desk photograph, in percent
export const desk = [
  { x: 35.4, y: 43.4, title: 'Sketchbook', text: 'Every logo on this site started here. Pencil is slow, and slow is useful when you’re deciding what to leave out.' },
  { x: 11.2, y: 28, title: 'Coffee', text: 'Always poured, usually forgotten. The second one is for whoever is on the call.' },
  { x: 9.9, y: 70.1, title: 'Masking tape', text: 'First versions go up on the wall for two days. If I still like one on the third morning, it stays.' },
  { x: 58.6, y: 21.3, title: 'Goose Chase medal', text: 'I walked every route before the signs went up. I got lost twice, which is how stop 7 ended up where it did.' },
  { x: 74.1, y: 22.5, title: 'Gulp, sour cherry', text: 'I keep the real thing on the desk while I work. A label on a screen never gets wet or rolls off a table.' },
  { x: 71.4, y: 39.1, title: 'A length of white cord', text: 'The line that runs through this site. I was bending cord into letter shapes and this one didn’t want to stop.' },
  { x: 90.3, y: 65.2, title: 'Colour cards', text: 'I choose colours under a bad lamp and next to a good window. The ones that survive both make the shortlist.' },
] as const;

export const steps = [
  { title: 'We talk', when: 'Week 1', text: 'One call, then one page from me saying what I think the real problem is. If I’ve got it wrong, this is the cheap moment to find out.', get: 'A brief we both agree on' },
  { title: 'I draw', when: 'Weeks 2 and 3', text: 'A lot of pencil, most of it bad. I throw those away and show you the three ideas worth arguing about.', get: 'Three directions' },
  { title: 'We test', when: 'Weeks 4 and 5', text: 'You pick one and I put it where it has to live: on a shelf, on a street corner, on an old phone in bright sun.', get: 'One design that holds up' },
  { title: 'I hand over', when: 'Week 6', text: 'Final files, colours, type and a guide short enough that your team will read it. Then I stay on hand for a month.', get: 'Everything, yours to keep' },
] as const;

export const fit = [
  { title: 'We’ll get on if', points: ['You’d rather be remembered than please everyone', 'Two people can make the decision, not twelve', 'You’ll post me the real product, not a photo of it', 'You want to know why, as well as what'] },
  { title: 'I’m the wrong person if', points: ['You need it by Friday', 'You’re hoping to see ten options', 'It should look like someone else’s, but legal', 'It’s already drawn and needs tracing'] },
] as const;

export const faq = [
  { question: 'Do you really work alone?', answer: 'Yes. If a project needs a photographer, a developer or a printer, I bring in someone I’ve worked with before, and you meet them at the start.' },
  { question: 'Can you work with our own design team?', answer: 'Happily. I can set the direction and hand it over, or sit in with the team while they build it out. Tell me which would help more.' },
  { question: 'Will you design just a logo?', answer: 'Sometimes. I’ll want to know where it’s going first, because a logo for a shop window and a logo for an app icon are different jobs.' },
  { question: 'Who owns the work?', answer: 'You do, all of it, once the final invoice is paid. I only ask to show it here.' },
  { question: 'How do payments work?', answer: 'Half to start and half when I hand over. For anything longer than two months we split it by month instead.' },
] as const;
