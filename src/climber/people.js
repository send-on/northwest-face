/** The four friends. Heights in metres: 5 ft 3 in is 1.60, 5 ft 10 in is 1.78. */
export const CREW = [
  { id: 'judy', name: 'Judy', body: 'f1', H: 1.60, feet: '5 ft 3', hair: 'pony', skin: '#c9946f', lip: '#a4584d', hairColor: '#120d0c', shirt: '#d8432f', trim: '#f3e3cf', pants: '#23272f', shoe: '#e6b23a', face: [0.10, 0.92, 1.05], line: 'Small hands. Finger cracks are home.' },
  { id: 'sophia', name: 'Sophia', body: 'f2', H: 1.60, feet: '5 ft 3', hair: 'bob', skin: '#d3a17e', lip: '#b0635c', hairColor: '#17100e', shirt: '#128a86', trim: '#ffd9a8', pants: '#a58f70', shoe: '#d14b63', face: [0.06, 1.05, 0.95], line: 'Calm feet. Never in a hurry on a slab.' },
  { id: 'oliver', name: 'Oliver', body: 'm1', H: 1.78, feet: '5 ft 10', hair: 'short', skin: '#c08f69', lip: '#97604f', hairColor: '#14100e', shirt: '#2f62c4', trim: '#f0efe8', pants: '#565a3e', shoe: '#e4572e', face: [0.05, 0.92, 0.85], line: 'Long reach. Big hands for wide cracks.' },
  { id: 'david', name: 'David', body: 'm2', H: 1.78, feet: '5 ft 10', hair: 'waves', skin: '#b98561', lip: '#8f5747', hairColor: '#1d1511', shirt: '#e0a021', trim: '#22252b', pants: '#33363f', shoe: '#39a37a', face: [0.07, 1.0, 0.9], line: 'Pulls hard. Rests well.' },
];
export const SKINS = ['#ead0b5', '#d8ab86', '#c08f69', '#9c6b48', '#744a30', '#4b2f20'], SHIRTS = ['#d8432f', '#e0a021', '#128a86', '#2f62c4', '#8a4fa3', '#e9e5da'], PANTS = ['#23272f', '#565a3e', '#a58f70', '#3c4d63'], HAIRS = ['#120d0c', '#3b2417', '#7a4a24', '#c79a56', '#8d8a86'];
/** what a body is good at: reach comes from height, thin cracks like small hands, wide ones like big hands */
export const traits = (H) => ({ H, small: Math.max(0, Math.min(1, (1.78 - H) / 0.18)) });
