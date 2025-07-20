export async function getSvgSize(url: string): Promise<{ width: number, height: number } | null> {
    const response = await fetch(url);
    const text = await response.text();
    const parser = new DOMParser();
    const svgDoc = parser.parseFromString(text, "image/svg+xml");
    const svg = svgDoc.querySelector("svg");

    if (svg) {
      const viewBox = svg.getAttribute("viewBox");
      if (viewBox) {
        const [, , width, height] = viewBox.split(" ").map(Number);
        return { width, height };
      } else {
        const width = parseFloat(svg.getAttribute("width") || "0");
        const height = parseFloat(svg.getAttribute("height") || "0");
        return { width, height };
      }
    }

    return null;
}