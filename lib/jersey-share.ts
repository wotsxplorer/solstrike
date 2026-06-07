export function getJerseyImagePath(teamCode: string): string {
    return `/jerseys/${teamCode.toUpperCase()}.webp`;
}

export function getDrawImagePath(): string {
    return `/jerseys/DRAW.webp`;
}

export function buildXShareUrl(matchLabel: string, teamName: string, imageUrl: string): string {
    const text = `I predicted ${teamName} in ${matchLabel}! 🏆 #Sol StrikerWorldCup #FIFA2026`;
    return `https://x.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(imageUrl)}`;
}
