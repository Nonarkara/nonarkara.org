/**
 * IOC — the wall of systems.
 *
 * "IOC" is Dr Non's word for the city systems: Bangkok IOC, Greater Kuching
 * IOC, the control towers, the atlases, the watch rooms. This is the list
 * of them, in the order he names them, with the address each one actually
 * answers on.
 *
 * Every URL here was checked against the live host before it was written
 * down. A wall of systems that are not there is a wall of lies, and a
 * dashboard that 404s teaches nobody anything except that the dashboard
 * is broken.
 *
 * Every cell shows its own system, photographed at its own address by
 * scripts/msh/ioc-captures.mjs. Systems used to share eight pictures, so
 * four cities wore the same one and several wore a blank. A picture of
 * another system is a wrong answer however alike the two look.
 */

/** The day the pictures were taken. The wall says it: they are stills. */
export const IOC_CAPTURED = '2026-12-13';

export const IOC = [
  { code: 'CHONBURI',  title: 'Chonburi Control Tower',   url: 'https://chonburi-control-tower.pages.dev',        shot: 'screenshots/ioc/chonburi.webp' },
  { code: 'NST',       title: 'Nakhon Si Thammarat',      url: 'https://nst.nonarkara.org/',                        shot: 'screenshots/ioc/nst.webp' },
  { code: 'BKK',       title: 'Bangkok IOC · BKK view',   url: 'https://bkk.nonarkara.org/',                        shot: 'screenshots/ioc/bkk.webp' },
  { code: 'ATLAS',     title: 'BKKx 3D Atlas',             url: 'https://atlas.nonarkara.org/',                      shot: 'screenshots/ioc/atlas.webp' },
  { code: 'YALA',      title: 'Yala Control Tower',        url: 'https://yala-control-tower.pages.dev/',             shot: 'screenshots/ioc/yala.webp' },
  { code: 'PHUKET',    title: 'Phuket Ops · War Room',     url: 'https://phuket.nonarkara.org/war-room',             shot: 'screenshots/ioc/phuket.webp' },
  { code: 'SIKHIO',    title: 'Sikhio Town Operations',    url: 'https://sikhio.nonarkara.org/',                     shot: 'screenshots/ioc/sikhio.webp' },
  { code: 'KL',        title: 'KL 3D Atlas',               url: 'https://kl.nonarkara.org',                          shot: 'screenshots/ioc/kl.webp' },
  { code: 'HCMC',      title: 'HCMCx Super Dashboard',     url: 'https://hcmc.nonarkara.org',                        shot: 'screenshots/ioc/hcmc.webp' },
  { code: 'JAKARTA',   title: 'Jakarta City Dashboard',    url: 'https://jakarta.nonarkara.org',                     shot: 'screenshots/ioc/jakarta.webp' },
  { code: 'CNX',       title: 'Chiang Mai War Room',       url: 'https://cnx.nonarkara.org',                        shot: 'screenshots/ioc/cnx.webp' },
  { code: 'LOPBURI',   title: 'Lopburi Operations',        url: 'https://lopburi.nonarkara.org/lopburi',             shot: 'screenshots/ioc/lopburi.webp' },
  { code: 'GLOBAL',    title: 'Global Monitor',            url: 'https://globalmonitor.nonarkara.org/',              shot: 'screenshots/ioc/global.webp' },
  { code: 'ASIA',      title: 'Asia Political Dashboard',  url: 'https://asia.nonarkara.org/',                       shot: 'screenshots/ioc/asia.webp' },
  { code: 'MEM',       title: 'Middle East Monitor',       url: 'https://mem.nonarkara.org/',                        shot: 'screenshots/ioc/mem.webp' },
  { code: 'NONARKARA', title: 'nonarkara.org',             url: 'https://nonarkara.org/',                           shot: 'screenshots/ioc/nonarkara.webp' },
  { code: 'KUCHING',   title: 'Greater Kuching IOC',       url: 'https://kuching.nonarkara.org',                     shot: 'screenshots/ioc/kuching.webp' },
  { code: 'MTT',       title: 'Muang Thong Thani',         url: 'https://mtt.nonarkara.org',                        shot: 'screenshots/ioc/mtt.webp' },
  { code: 'CHULA',     title: 'Chula Control Tower',       url: 'https://chula.nonarkara.org/',                      shot: 'screenshots/ioc/chula.webp' },
  { code: 'KMITL',     title: 'KMITL Control Tower',       url: 'https://kmitl-control-tower.pages.dev/',            shot: 'screenshots/ioc/kmitl.webp' },
];

/** The number of cells, so the grid can be sized from the count and not the width. */
export const IOC_COUNT = IOC.length;

/**
 * The column count, chosen from the count.
 *
 * A grid whose columns do not divide its items strands the last one
 * alone beside empty cells — a hole, not a rhythm. 20 items: four columns
 * gives five full rows; five gives four. Four is the one that reads.
 */
export const IOC_COLUMNS = 4;
