export function formatNumber(value: number): string {
    if (value == -1) {
        return '∞'
    }
    return value.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}