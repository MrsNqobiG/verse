// Real, free things to watch and look at. Videos play in YouTube's own privacy-enhanced player (never re-hosted);
// paintings are public domain, served by Wikimedia Commons. Every video id was checked with YouTube's oEmbed.
export type Video = { id: string; title: string; by: string; note: string };
export type Painting = { file: string; title: string; artist: string; year: string; ref: string; story: string; tall?: boolean };

export const VIDEOS: Video[] = [
  { id: 'zE-BRp51uzQ', title: 'Advent: Joy', by: 'BibleProject', note: 'Visual podcast' },
  { id: '5LWpqaDTyJY', title: 'Advent: Peace', by: 'BibleProject', note: 'Visual podcast' },
  { id: '091BSCdZ9NU', title: 'Advent: Hope', by: 'BibleProject', note: 'Visual podcast' },
  { id: 'NDUnOhyqfC0', title: 'Pentecost and the Spirit of God', by: 'BibleProject', note: 'Short film' },
  { id: 'fxDfuTDJWbQ', title: 'Isaiah 61 and the Spirit of God', by: 'BibleProject', note: 'Short film' },
  { id: 'yfx_i9-a0JU', title: 'Samson and the Spirit of God', by: 'BibleProject', note: 'Short film' },
];
export const thumb = (v: Video) => `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`;
export const embed = (v: Video) => `https://www.youtube-nocookie.com/embed/${v.id}?autoplay=1&rel=0&cc_load_policy=1&playsinline=1`;

const C = 'https://thumb.wikimedia.org/wikipedia/commons/thumb/';
export const PAINTINGS: Painting[] = [
  { file: '9/93/Rembrandt_Harmensz_van_Rijn_-_Return_of_the_Prodigal_Son_-_Google_Art_Project.jpg', title: 'The Return of the Prodigal Son', artist: 'Rembrandt', year: 'c. 1668', ref: 'Luke 15:20', story: 'The son comes home with a speech ready. The father runs before he can finish it.', tall: true },
  { file: 'a/ac/Henry_Ossawa_Tanner_-_The_Annunciation.jpg', title: 'The Annunciation', artist: 'Henry Ossawa Tanner', year: '1898', ref: 'Luke 1:30', story: 'No wings, no halo. Just a teenage girl on an unmade bed, and light.' },
  { file: '4/48/The_Calling_of_Saint_Matthew-Caravaggo_%281599-1600%29.jpg', title: 'The Calling of Saint Matthew', artist: 'Caravaggio', year: '1599–1600', ref: 'Matthew 9:9', story: 'Mid-count at the tax table. One pointed finger, and a whole life changes direction.' },
  { file: 'f/f3/Rembrandt_Christ_in_the_Storm_on_the_Lake_of_Galilee.jpg', title: 'The Storm on the Sea of Galilee', artist: 'Rembrandt', year: '1633', ref: 'Mark 4:38', story: 'Half the boat is panicking. One man is asleep. Rembrandt painted himself in, holding on.', tall: true },
  { file: '4/4f/Johannes_%28Jan%29_Vermeer_-_Christ_in_the_House_of_Martha_and_Mary_-_Google_Art_Project.jpg', title: 'Christ in the House of Martha and Mary', artist: 'Johannes Vermeer', year: 'c. 1655', ref: 'Luke 10:42', story: 'Martha brought the bread. Mary brought her full attention. Both are welcome at this table.' },
];
const name = (f: string) => f.slice(f.lastIndexOf('/') + 1);
export const img = (p: Painting, w = 960) => `${C}${p.file}/${w}px-${name(p.file)}`;
