// The IDs are shared with existing saves.
const birds = [
    ['gold', 'Classic Gold', '#ffbf10', '#f57e05', '#e72522'],
    ['cyber', 'Cyber Cyan', '#25f2ff', '#0871c9', '#27345c'],
    ['crimson', 'Crimson Phoenix', '#ff4733', '#b70925', '#ff9414'],
    ['emerald', 'Emerald Dragon', '#2bed99', '#058871', '#5021ae'],
    ['purple', 'Vaporwave Neon', '#b87aff', '#6931cc', '#ff3887'],
    ['shadow', 'Shadow Stealth', '#3d435c', '#121420', '#e71d36'],
    ['white', 'Celestial Angel', '#fffafa', '#92c6ef', '#ffaf00'],
    ['orange', 'Solar Flare', '#ff8906', '#d53010', '#175cb2'],
    ['pink', 'Sakura Blossom', '#ffa6cd', '#ec4784', '#c61d60'],
    ['cyan', 'Aurora Frost', '#95cfff', '#2b7acb', '#16a19e'],
    ['galaxy', 'Cosmic Void', '#4544bc', '#201767', '#00cdde'],
    ['pixel', 'Retro 8-Bit', '#ee313a', '#132658', '#2262cb'],
].map(([id, name, primary, secondary, scarf]) => ({ id, name, primary, secondary, scarf }));

const worlds = [
    ['sunny', 'Sunny Sky', '#12af88'],
    ['sunset', 'Sunset Synthwave', '#8425dc'],
    ['night', 'Cyber City Night', '#1563c6'],
    ['forest', 'Enchanted Forest', '#18845d', 'fireflies'],
    ['mountains', 'Alpine Aurora', '#5080cb', 'snow'],
    ['ocean', 'Deep Ocean', '#eb6249', 'bubbles'],
    ['pixel', 'Retro Pixel World', '#78ae22'],
    ['space', 'Cosmic Space', '#8045c6'],
    ['rain', 'Rainy Cyberpunk', '#ab2d88', 'rain'],
    ['snow', 'Winter Snowstorm', '#3b88a9', 'snow'],
    ['desert', 'Golden Desert', '#bb5326'],
].map(([id, name, enamel, weather = 'none']) => ({ id, name, enamel, weather }));
