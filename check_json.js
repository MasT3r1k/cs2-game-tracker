const fs = require('fs');

async function main() {
    const file = fs.readFileSync('c:/a/stats-manager/match730_003762233403873689981_0040144278_192_wingman.json', 'utf8');
    const data = JSON.parse(file);
    if (data.infernoPositions && data.infernoPositions.length > 0) {
        console.log("Inferno positions keys:");
        console.log(Object.keys(data.infernoPositions[0]));
        if (data.infernoPositions[0].convexHull) {
            console.log("convexHull keys:", Object.keys(data.infernoPositions[0].convexHull[0] || {}));
        }
    }
}

main().catch(console.error);
