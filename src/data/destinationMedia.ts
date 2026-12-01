export interface DestinationMedia {
  imageUrl: string;
  alt: string;
}

const u = (photoId: string, width = 1000) =>
  `https://images.unsplash.com/${photoId}?auto=format&fit=crop&w=${width}&q=80`;

/** Dramatic jagged mountain ridge cut-out used in the hero poster */
export const HERO_CUTOUT_PHOTO = u('photo-1464822759023-fed622ff2c3b', 1800);

/** Editorial inline pill imagery for the "How it works" lead statement */
export const EDITORIAL_PILL_PHOTOS = {
  mountains: u('photo-1506905925346-21bda4d32df4', 600),
  coast: u('photo-1428908799722-0a74e26ce7f6', 600),
};

export const DESTINATION_MEDIA: Record<string, DestinationMedia> = {
  manali: {
    imageUrl: u('photo-1626621341517-bbf3d9990a23'),
    alt: 'Snow-dusted pine ridges and mountain valley in Manali',
  },
  'leh-ladakh': {
    imageUrl: u('photo-1544735716-392fe2489ffa'),
    alt: 'High-altitude Himalayan peaks and mountain pass in Leh-Ladakh',
  },
  goa: {
    imageUrl: u('photo-1512343879784-a960bf40e7f2'),
    alt: 'Palm-lined golden shoreline and Arabian Sea surf in Goa',
  },
  jaipur: {
    imageUrl: u('photo-1477587458883-47145ed94245'),
    alt: 'Terracotta palace facade and sandstone arches in Jaipur',
  },
  udaipur: {
    imageUrl: u('photo-1524492412937-b28074a5d7da'),
    alt: 'Historic marble palace architecture overlooking calm water in Udaipur',
  },
  rishikesh: {
    imageUrl: u('photo-1544735716-ea9ef790f501'),
    alt: 'Misty river valley and Himalayan foothills in Rishikesh',
  },
  alleppey: {
    imageUrl: u('photo-1602216056096-3b40cc0c9944'),
    alt: 'Coconut palms along tranquil Kerala backwaters in Alleppey',
  },
  munnar: {
    imageUrl: u('photo-1596178065887-1198b6148b2b'),
    alt: 'Emerald terraced tea hills veiled in mist in Munnar',
  },
  andaman: {
    imageUrl: u('photo-1507525428034-b723cf961d3e'),
    alt: 'Clear turquoise cove and white sand beach in Andaman',
  },
  darjeeling: {
    imageUrl: u('photo-1519681393784-d120267933ba'),
    alt: 'Cool alpine ridges and morning light over Darjeeling hills',
  },
  varanasi: {
    imageUrl: u('photo-1561361513-2d000a50f0dc'),
    alt: 'Historic sandstone ghats along the riverfront in Varanasi',
  },
  shimla: {
    imageUrl: u('photo-1506905925346-21bda4d32df4'),
    alt: 'Cedar-covered mountain ridges above Shimla',
  },
  coorg: {
    imageUrl: u('photo-1501785888041-af3ef285b470'),
    alt: 'Lush green hills and misty lake valley in Coorg',
  },
  hampi: {
    imageUrl: u('photo-1587474260584-136574528ed5'),
    alt: 'Ancient carved stone heritage monument in Hampi',
  },
  'spiti-valley': {
    imageUrl: u('photo-1464822759023-fed622ff2c3b'),
    alt: 'Rugged dramatic mountain peaks in Spiti Valley',
  },
  bali: {
    imageUrl: u('photo-1537996194471-e657df975ab4'),
    alt: 'Lush tropical rice terraces and temple greens in Bali',
  },
  phuket: {
    imageUrl: u('photo-1589394815804-964ed0be2eb5'),
    alt: 'Limestone sea cliffs and emerald bay water in Phuket',
  },
  dubai: {
    imageUrl: u('photo-1512453979798-5ea266f8880c'),
    alt: 'Modern skyline towers rising above the coast in Dubai',
  },
  singapore: {
    imageUrl: u('photo-1525625293386-3f8f99389edd'),
    alt: 'Waterfront gardens and illuminated skyline in Singapore',
  },
  maldives: {
    imageUrl: u('photo-1514282401047-d79a71a590e8'),
    alt: 'Overwater villas and turquoise lagoon in the Maldives',
  },
  vietnam: {
    imageUrl: u('photo-1528127269322-539801943592'),
    alt: 'Emerald limestone karst islands rising from Ha Long Bay, Vietnam',
  },
  'sri-lanka': {
    imageUrl: u('photo-1586500036706-41963de24d8b'),
    alt: 'Tropical coastline and palm-fringed shoreline in Sri Lanka',
  },
  pokhara: {
    imageUrl: u('photo-1544620347-c4fd4a3d5957'),
    alt: 'Lakeside mountain panorama beneath the Annapurna range in Pokhara',
  },
  bhutan: {
    imageUrl: u('photo-1553856622-d1b352e9a211'),
    alt: 'Forested Himalayan valley and traditional architecture in Bhutan',
  },
  switzerland: {
    imageUrl: u('photo-1530122037265-a5f1f91d3b99'),
    alt: 'Alpine lake and snow-capped peaks in Switzerland',
  },
  paris: {
    imageUrl: u('photo-1502602898657-3e91760cbb34'),
    alt: 'Classic Parisian avenues and the Eiffel Tower at golden hour',
  },
  tokyo: {
    imageUrl: u('photo-1503899036084-c55cdd92da26'),
    alt: 'Glowing evening cityscape and neon avenues in Tokyo',
  },
  istanbul: {
    imageUrl: u('photo-1541432901042-2d8bd64b4a9b'),
    alt: 'Historic skyline domes and Bosphorus strait in Istanbul',
  },
  'kuala-lumpur': {
    imageUrl: u('photo-1596422846543-75c6fc197f07'),
    alt: 'Twin towers and lush city park in Kuala Lumpur',
  },
  seoul: {
    imageUrl: u('photo-1517154421773-0529f29ea451'),
    alt: 'Traditional rooftops framed against mountain ridges in Seoul',
  },
};

export function getDestinationMedia(
  destinationId: string,
  destinationName: string
): DestinationMedia {
  return (
    DESTINATION_MEDIA[destinationId] ?? {
      imageUrl: u('photo-1668566641797-59d553e7656f'),
      alt: `Scenic travel landscape in ${destinationName}`,
    }
  );
}
