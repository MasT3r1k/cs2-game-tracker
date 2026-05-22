export function matchTokenCheck(value: string): boolean {
    return (value.length == 34 && /^[0-9a-zA-Z-]+$/.test(value) && value.split('-').length == 6 && value.toLowerCase().startsWith('csgo'));
}