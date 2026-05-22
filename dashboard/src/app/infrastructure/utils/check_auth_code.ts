export function authCodeCheck(value: string): boolean {
    return (value.length == 15 && /^[0-9a-zA-Z-]+$/.test(value) && value.split('-').length == 3);
  }