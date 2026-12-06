// Sample curriculum loaded by the seed script: 6 courses, 11 lessons, one practice question per lesson.
// Lessons inside a course are sequential: each one requires the previous lesson to be at 60%+ mastery.

export const SEED_COURSES = [
  {
    title: 'JavaScript',
    slug: 'javascript',
    description: 'Core language mechanics, closures, asynchronous execution, and modern ES6+ patterns.',
    topics: [
      {
        title: 'Variables & Scope',
        code: `const taxRate = 0.18;
let cartTotal = 250;
cartTotal += cartTotal * taxRate;
console.log(cartTotal);`,
        qPrompt: 'Which keyword creates a block-scoped variable that cannot be reassigned?',
        options: ['var', 'let', 'const', 'static'],
        correct: 'const',
        explanation: 'const creates a block-scoped binding whose reference cannot be reassigned.',
      },
      {
        title: 'Functions & Closures',
        code: `function createCounter() {
  let count = 0;
  return () => ++count;
}
const next = createCounter();`,
        qPrompt: 'What allows an inner function to remember variables from its outer lexical scope?',
        options: ['Hoisting', 'Closure', 'Event Bubbling', 'Prototypal Shadowing'],
        correct: 'Closure',
        explanation: 'A closure bundles a function with references to its surrounding lexical environment.',
      },
      {
        title: 'Arrays & Array Methods',
        code: `const scores = [72, 88, 94];
const highScores = scores.filter((s) => s >= 85);`,
        qPrompt: 'Which method returns a new array containing only elements that pass a predicate test?',
        options: ['map()', 'filter()', 'forEach()', 'reduce()'],
        correct: 'filter()',
        explanation: 'filter() creates a shallow copy containing elements for which the callback returns true.',
      },
      {
        title: 'Objects & Destructuring',
        code: `const learner = { name: 'Aarav', mastery: 86 };
const { name, mastery } = learner;`,
        qPrompt: 'How do you safely read a deeply nested property without throwing if an intermediate key is nullish?',
        options: ['Optional chaining (?.)', 'Nullish coalescing (??)', 'Strict equality (===)', 'Spread (...)'],
        correct: 'Optional chaining (?.)',
        explanation: 'Optional chaining (?.) short-circuits and evaluates to undefined if a reference is null or undefined.',
      },
      {
        title: 'Promises & Async/Await',
        code: `async function loadProfile(id: string) {
  const res = await fetch('/api/users/' + id);
  return res.json();
}`,
        qPrompt: 'What does an async function always return in JavaScript?',
        options: ['A synchronous value', 'A Promise', 'An EventEmitter', 'Undefined'],
        correct: 'A Promise',
        explanation: 'Every async function wraps its return value inside a resolved Promise.',
      },
    ],
  },
  {
    title: 'React',
    slug: 'react',
    description: 'Component architecture, state management, hooks lifecycle, and rendering performance.',
    topics: [
      {
        title: 'Components & Props',
        code: `function Badge({ label }: { label: string }) {
  return <span className="badge">{label}</span>;
}`,
        qPrompt: 'In React, how does data flow between parent and child components by default?',
        options: ['Two-way binding', 'Unidirectional (top-down via props)', 'Bottom-up via DOM', 'Global mutation'],
        correct: 'Unidirectional (top-down via props)',
        explanation: 'React enforces one-way data flow from parent components down to children via props.',
      },
      {
        title: 'useState & useEffect Hooks',
        code: `const [count, setCount] = useState(0);
useEffect(() => {
  document.title = 'Count: ' + count;
}, [count]);`,
        qPrompt: 'When does a useEffect hook with an empty dependency array [] run?',
        options: ['On every render', 'Only once after initial mount', 'Only on unmount', 'Never'],
        correct: 'Only once after initial mount',
        explanation: 'An empty dependency array tells React the effect does not depend on changing values, running once after mount.',
      },
    ],
  },
  {
    title: 'Node.js',
    slug: 'nodejs',
    description: 'Event-driven backend runtime, Express REST APIs, middleware, and async I/O.',
    topics: [
      {
        title: 'Event Loop & Non-Blocking I/O',
        code: `import fs from 'node:fs/promises';
const content = await fs.readFile('notes.txt', 'utf8');`,
        qPrompt: 'Why can Node.js handle thousands of concurrent I/O requests on a single main thread?',
        options: ['Multi-threaded DOM', 'Non-blocking event loop delegating I/O to OS/libuv', 'Synchronous locking', 'Browser sandbox'],
        correct: 'Non-blocking event loop delegating I/O to OS/libuv',
        explanation: 'libuv offloads I/O operations and schedules callbacks onto the event loop upon completion.',
      },
    ],
  },
  {
    title: 'Python',
    slug: 'python',
    description: 'Clean syntax, data structures, comprehensions, and algorithmic problem solving.',
    topics: [
      {
        title: 'Lists, Dictionaries & Comprehensions',
        code: `squares = [x * x for x in range(6) if x % 2 == 0]`,
        qPrompt: 'What is the average time complexity of looking up a key in a Python dict?',
        options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'],
        correct: 'O(1)',
        explanation: 'Python dictionaries are implemented as hash tables with average O(1) lookup time.',
      },
    ],
  },
  {
    title: 'Database Management System',
    slug: 'dbms',
    description: 'Relational modeling, normalization, indexing, ACID transactions, and NoSQL schemas.',
    topics: [
      {
        title: 'Normalization & Indexing',
        code: `CREATE INDEX idx_attempts_user ON quiz_attempts(user_id, created_at DESC);`,
        qPrompt: 'Which normal form eliminates transitive functional dependencies on non-prime attributes?',
        options: ['1NF', '2NF', '3NF', '0NF'],
        correct: '3NF',
        explanation: 'Third Normal Form (3NF) requires 2NF plus no transitive dependencies of non-key attributes on candidate keys.',
      },
    ],
  },
  {
    title: 'Computer Networks',
    slug: 'computer-networks',
    description: 'OSI/TCP-IP layers, HTTP/HTTPS, DNS resolution, routing, and transport reliability.',
    topics: [
      {
        title: 'TCP vs UDP & HTTP Lifecycle',
        code: `GET /api/analytics/dashboard HTTP/1.1
Host: api.edumind.ai
Authorization: Bearer <token>`,
        qPrompt: 'Which transport protocol guarantees ordered, reliable delivery using acknowledgments and retransmissions?',
        options: ['UDP', 'TCP', 'ICMP', 'ARP'],
        correct: 'TCP',
        explanation: 'TCP uses sequence numbers, ACKs, and flow/congestion control for reliable ordered byte streams.',
      },
    ],
  },
];
