export const fallbackEngineService = {
  generateTutorReply(params: {
    message: string;
    topic?: string;
    weakTopics?: string[];
    explanationStyle?: string;
  }): string {
    const topicLabel = params.topic || 'this concept';
    const lower = params.message.toLowerCase();
    const weakNote =
      params.weakTopics && params.weakTopics.length > 0
        ? `\n\nNote from your learning profile: keep an eye on **${params.weakTopics
            .slice(0, 2)
            .join(', ')}**, as strengthening those will make ${topicLabel} click faster.`
        : '';

    if (lower.includes('hint')) {
      return `Here is a guiding hint for **${topicLabel}**:\n1. Break the problem into inputs, state changes, and expected output.\n2. Check edge cases (empty values, scope boundaries, or async timing) before jumping to the final answer.\n\nTry answering with that clue, and I will verify your reasoning!${weakNote}`;
    }

    if (lower.includes('step')) {
      return `Let's walk through **${topicLabel}** step-by-step:\n• **Step 1 — Core Definition:** Identify what problem ${topicLabel} solves.\n• **Step 2 — Mechanics:** Trace how data flows from declaration to execution.\n• **Step 3 — Common Pitfall:** Watch out for mutability, scope leaks, or unhandled errors.\n• **Step 4 — Mini Check:** Try writing a 4-line example in your own words.${weakNote}`;
    }

    if (lower.includes('example') || lower.includes('real-world')) {
      return `Real-world analogy for **${topicLabel}**:\nThink of a restaurant kitchen order ticket. The ticket carries the exact context (variables/state) needed by the chef even after the waiter moves on to another table. Similarly, ${topicLabel} preserves structure and predictable behavior in software systems.${weakNote}`;
    }

    if (lower.includes('test') || lower.includes('quiz')) {
      return `Quick check on **${topicLabel}**:\nQuestion: What happens if you access or modify state outside its expected boundary in ${topicLabel}?\nReply with your explanation first — I will give feedback before revealing the textbook solution!${weakNote}`;
    }

    return `Let's focus on **${topicLabel}**:\nIn plain terms, ${topicLabel} helps you structure logic cleanly and avoid predictable bugs. Start by identifying the core rule, test it on a small concrete input, and verify the output.\n\nWould you like a hint, a step-by-step breakdown, or a practice question next?${weakNote}`;
  },

  generateExplanation(params: { concept: string; mode: string; topic?: string }): string {
    const { concept, mode, topic } = params;
    const ctx = topic ? ` (in ${topic})` : '';
    switch (mode) {
      case 'beginner':
        return `${concept}${ctx} — Beginner View:\nImagine you are learning this on day one. ${concept} is simply a named building block that lets a program remember, organize, or transform information reliably without repeating code.`;
      case 'real_world':
        return `${concept}${ctx} — Real-World Example:\nThink of a labeled locker at a gym: the label is the identifier, and whatever you store inside is the value. ${concept} works the same way so your code can retrieve and update information cleanly.`;
      case 'step_by_step':
        return `${concept}${ctx} — Step-by-Step:\n1. Identify the purpose of ${concept}.\n2. Declare or initialize it with clear inputs.\n3. Observe how it behaves during execution.\n4. Verify the result on an edge case.`;
      case 'hindi':
        return `${concept}${ctx} — सरल हिंदी व्याख्या:\n${concept} प्रोग्रामिंग की एक महत्वपूर्ण अवधारणा है जो डेटा और लॉजिक को व्यवस्थित तरीके से संभालने में मदद करती है। पहले इसके मूल नियम को छोटे उदाहरण से समझें और फिर अभ्यास प्रश्न हल करें।`;
      case 'hinglish':
        return `${concept}${ctx} — Hinglish Explanation:\nSimple words mein, ${concept} ek core building block hai jo aapke code ko clean aur predictable banata hai. Pehle ek chhota input-output example dekho, phir edge cases test karo.`;
      default:
        return `${concept}${ctx} — Simple English:\n${concept} is a foundational concept that keeps data and execution predictable. Focus on how inputs enter, how state changes, and what output is produced.`;
    }
  },

  generateStudyMaterial(params: {
    subject: string;
    topic: string;
    difficulty: string;
    language: string;
    toolType: string;
  }): string {
    const { subject, topic, difficulty, language, toolType } = params;
    return `# ${toolType}: ${topic} (${subject})
Difficulty: ${difficulty} | Language: ${language}

## Core Overview
${topic} is a key concept in ${subject}. Mastering it strengthens problem-solving accuracy and prepares you for dependent modules.

## Key Concepts
1. Foundational syntax and mental model of ${topic}.
2. Typical real-world use cases and performance considerations.
3. Common mistakes learners make under exam pressure and how to avoid them.

## Quick Self-Check Prompts
- Explain ${topic} in two sentences without looking at notes.
- Write one valid example and one broken example, then explain why the second fails.
- Connect ${topic} to the previous topic you studied in ${subject}.
`;
  },
};
