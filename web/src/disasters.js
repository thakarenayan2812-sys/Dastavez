import { CloudRain, Droplets, Tornado } from 'lucide-react';

/** Kinds of disaster that leave water on the ground, which radar can measure. */
export const KINDS = {
  flood: { Icon: Droplets, en: 'Flood', mr: 'पूर', hi: 'बाढ़' },
  rain: { Icon: CloudRain, en: 'Heavy rain', mr: 'अतिवृष्टी', hi: 'भारी बारिश' },
  cyclone: { Icon: Tornado, en: 'Cyclone', mr: 'चक्रीवादळ', hi: 'चक्रवात' },
};
