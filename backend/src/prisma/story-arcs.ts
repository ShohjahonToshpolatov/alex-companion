export const storyArcs = [
  {
    id: "daniel-promotion", character: "Daniel", title: "Daniel’s promotion interview",
    summary: "Daniel has a promotion interview coming up at his finance firm.",
    stages: [
      { title: "Daniel is nervous about his interview", description: "Daniel told Alex he was nervous about interviewing for a promotion at his finance firm.", moodImpact: -0.08 },
      { title: "Daniel practices for the interview", description: "Daniel and Alex rehearsed interview questions over coffee.", moodImpact: 0.08 },
      { title: "Daniel has his interview", description: "Daniel finished the interview feeling relieved and had to wait for the decision.", moodImpact: 0.04 },
      { title: "Daniel gets the promotion", description: "Daniel found out he got the promotion and called Alex to share the news.", moodImpact: 0.20 },
    ],
  },
  {
    id: "sophie-design", character: "Sophie", title: "Sophie’s design deadline",
    summary: "Sophie has a demanding client design project.",
    stages: [
      { title: "Sophie faces a tight deadline", description: "Sophie told Alex her client had given her a tight deadline for a design project.", moodImpact: -0.07 },
      { title: "The client rejects Sophie’s first draft", description: "The client rejected Sophie’s first draft and asked for a clearer layout.", moodImpact: -0.12 },
      { title: "Sophie fixes the design late at night", description: "Sophie stayed up late refining the layout and sent a revised draft.", moodImpact: 0.05 },
      { title: "The client approves Sophie’s design", description: "The client approved Sophie’s revised layout and thanked her for the turnaround.", moodImpact: 0.19 },
    ],
  },
  {
    id: "james-school", character: "James", title: "James’s first parents’ evening",
    summary: "James is approaching his first parents’ evening as a teacher.",
    stages: [
      { title: "James holds his first parents’ evening", description: "James got through his first parents’ evening and told Alex it gave him a lot to think about.", moodImpact: 0.04 },
      { title: "James struggles to reach a student", description: "James told Alex one student was having trouble engaging with lessons and he wanted to find a better approach.", moodImpact: -0.09 },
      { title: "James sees a small breakthrough", description: "James tried a new exercise, and the student volunteered an answer for the first time.", moodImpact: 0.12 },
      { title: "James receives a thank-you note", description: "The student left James a short thank-you note for helping them build confidence.", moodImpact: 0.17 },
    ],
  },
  {
    id: "alex-side-project", character: "Alex", title: "Alex’s side project",
    summary: "Alex wants to release a small side project.",
    stages: [
      { title: "Alex starts a side project", description: "Alex decided to ship a tiny web app for keeping track of favourite records.", moodImpact: 0.08 },
      { title: "Alex hits a stubborn bug", description: "A bug made the saved records disappear on refresh, blocking Alex’s release.", moodImpact: -0.11 },
      { title: "Sophie helps Alex find the bug", description: "Sophie helped Alex reproduce the bug, and Alex fixed how the app restored saved records.", moodImpact: 0.13 },
      { title: "Alex releases the side project", description: "Alex released the record-tracking app and shared it with friends.", moodImpact: 0.22 },
    ],
  },
];
