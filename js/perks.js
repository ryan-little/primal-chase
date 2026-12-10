// Instincts: the cat grows harder to kill the longer it lives. One choice of three each dawn,
// and another at every secret the land gives up.

export const PERKS = [
  { id: 'coat', name: 'Thick Coat', max: 3, text: 'All heat you build is 15% lower.' },
  { id: 'stride', name: 'Long Stride', max: 3, text: 'Trot 7% faster.' },
  { id: 'lungs', name: 'Deep Lungs', max: 3, text: 'Sprinting drains 15% less stamina; it refills 20% faster.' },
  { id: 'camel', name: 'Dry Throat', max: 3, text: 'Thirst grows 18% slower.' },
  { id: 'softpaws', name: 'Soft Paws', max: 3, text: 'Your prints are 25% fainter. The band loses the trail more often.' },
  { id: 'ghost', name: 'Ghost', max: 3, text: 'Hunters see you from 12% less far.' },
  { id: 'pounce', name: 'Killing Leap', max: 2, text: 'Pounces fly 25% farther and cost 20% less.' },
  { id: 'hide', name: 'Scarred Hide', max: 3, text: 'Take 15% less damage.' },
  { id: 'river', name: 'River Cat', max: 1, text: 'Move 40% faster in water. Crocodiles notice you half as often.' },
  { id: 'night', name: 'Night Stalker', max: 1, text: 'At night: 12% faster, stamina refills 50% faster.' },
  { id: 'scavenger', name: 'Scavenger', max: 2, text: 'Kills carry 40% more meat, and you eat 40% faster.' },
  { id: 'wind', name: 'Second Wind', max: 1, text: 'Once a day, running dry refills your stamina and sheds 30 heat.' },
  { id: 'sense', name: 'Sixth Sense', max: 1, text: 'Spear throws take longer to wind up.' },
  { id: 'apex', name: 'Apex', max: 2, text: 'Knocked-down hunters stay down twice as long. Each takedown heals you.' },
  { id: 'nose', name: 'Keen Nose', max: 1, text: 'Always sense water, prey and nearby secrets, from farther away.' },
  { id: 'marathon', name: 'Marathon', max: 2, text: 'Trotting builds 25% less heat.' },
];

export const PERK_BY_ID = Object.fromEntries(PERKS.map((p) => [p.id, p]));
