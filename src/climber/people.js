/** Two editions come from this code: the four friends, or (VITE_EDITION=open) a climber you name and dress yourself, with nobody else built in. */
export const OPEN = import.meta.env?.VITE_EDITION === 'open';
/** The four friends. Heights in metres: 5 ft 3 in is 1.60, 5 ft 10 in is 1.78. */
export const CREW = import.meta.env?.VITE_EDITION === 'open' ? [] : [
  { id: 'judy', name: 'Judy', body: 'f1', H: 1.60, feet: '5 ft 3', hair: 'pony', skin: '#dcae8d', lip: '#b8626a', hairColor: '#1c1412', shirt: '#c21f78', trim: '#e9e3e6', pants: '#46303a', shoe: '#8d97a3', neck: '#33353c', face: [0.12, 0.70, 1.0], line: 'Small hands. Finger cracks are home.' },
  { id: 'sophia', name: 'Sophia', body: 'f2', H: 1.60, feet: '5 ft 3', hair: 'pony', skin: '#d9ab89', lip: '#b25f5c', hairColor: '#211612', shirt: '#17525c', trim: '#a9d3cc', pants: '#2b303c', shoe: '#b5553c', neck: '#1d5f69', face: [0.10, 0.76, 1.05], line: 'Calm feet. Never in a hurry on a slab.' },
  { id: 'oliver', name: 'Oliver', body: 'm1', H: 1.78, feet: '5 ft 10', hair: 'sweep', skin: '#d2a688', lip: '#a8695c', hairColor: '#1b1511', shirt: '#e6ddd2', trim: '#e3a62f', pants: '#97702f', shoe: '#5f8d9c', neck: '#23303c', accent: '#cf6526', face: [0.09, 0.78, 0.9], line: 'Long reach. Big hands for wide cracks.' },
  { id: 'david', name: 'David', body: 'm2', H: 1.78, feet: '5 ft 10', hair: 'quiff', skin: '#cfa07c', lip: '#a4645a', hairColor: '#171210', shirt: '#138cc4', trim: '#1c4b78', pants: '#6d7378', shoe: '#d9792e', neck: '#1179ad', face: [0.09, 0.74, 0.95], line: 'Pulls hard. Rests well.' },
];
export const SKINS = ['#ead0b5', '#d8ab86', '#c08f69', '#9c6b48', '#744a30', '#4b2f20'], SHIRTS = ['#d8432f', '#e0a021', '#128a86', '#2f62c4', '#8a4fa3', '#e9e5da'], PANTS = ['#23272f', '#565a3e', '#a58f70', '#3c4d63'], HAIRS = ['#120d0c', '#3b2417', '#7a4a24', '#c79a56', '#8d8a86'];
/** what a body is good at: reach comes from height, thin cracks like small hands, wide ones like big hands */
export const traits = (H) => ({ H, small: Math.max(0, Math.min(1, (1.78 - H) / 0.18)) });
