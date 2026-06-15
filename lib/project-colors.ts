const MACARON_COLORS = [
  { bg: "hsl(0, 60%, 92%)", text: "hsl(0, 60%, 35%)" },
  { bg: "hsl(30, 60%, 92%)", text: "hsl(30, 60%, 35%)" },
  { bg: "hsl(60, 60%, 92%)", text: "hsl(60, 60%, 35%)" },
  { bg: "hsl(120, 40%, 92%)", text: "hsl(120, 40%, 35%)" },
  { bg: "hsl(180, 50%, 92%)", text: "hsl(180, 50%, 35%)" },
  { bg: "hsl(210, 60%, 92%)", text: "hsl(210, 60%, 35%)" },
  { bg: "hsl(270, 50%, 92%)", text: "hsl(270, 50%, 35%)" },
  { bg: "hsl(330, 50%, 92%)", text: "hsl(330, 50%, 35%)" },
  { bg: "hsl(15, 55%, 92%)", text: "hsl(15, 55%, 35%)" },
  { bg: "hsl(90, 45%, 92%)", text: "hsl(90, 45%, 35%)" },
  { bg: "hsl(150, 45%, 92%)", text: "hsl(150, 45%, 35%)" },
  { bg: "hsl(240, 50%, 92%)", text: "hsl(240, 50%, 35%)" },
];

export function getProjectColorStyle(
  projectName: string,
  selected: boolean = true,
): React.CSSProperties {
  let hash = 0;
  for (let i = 0; i < projectName.length; i++) {
    hash = projectName.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % MACARON_COLORS.length;
  const color = MACARON_COLORS[index];

  return {
    backgroundColor: color.bg,
    color: color.text,
    opacity: selected ? 1 : 0.5,
  };
}
