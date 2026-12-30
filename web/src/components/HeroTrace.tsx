import { useEffect, useRef, useState, type AnimationEvent, type CSSProperties, type ReactNode } from 'react'

// Traced from /public/hero/hero-1.webp, in that photo's own pixels (1920 x 1441).
// Re-trace these if the first hero photo is ever replaced.

/** Curved front: roof eave, cornice band and floor courses. */
const FACADE = [
  'M627 391C633 383 648 359 661 344C674 329 689 314 705 301C721 288 738 277 755 267C772 257 787 249 805 242C823 235 844 229 861 225C878 221 889 219 905 217C921 215 936 214 955 214C974 214 998 217 1017 220C1036 223 1052 226 1068 231C1084 236 1104 244 1111 247',
  'M1111 247L1146 225L1183 216',
  'M656 759C665 755 687 744 708 735C729 726 758 712 782 703C807 693 832 684 856 678C881 672 909 669 930 667C952 666 966 665 986 667C1006 668 1030 672 1049 676C1068 679 1085 681 1101 685C1117 689 1138 698 1145 700',
  'M653 784C662 779 687 762 708 751C730 740 758 729 782 720C807 711 832 705 856 700C881 695 908 692 930 690C953 689 970 688 990 689C1009 690 1030 693 1049 696C1067 700 1084 703 1101 708C1117 713 1141 722 1149 725',
  'M1145 700L1197 677L1245 631',
  'M664 477C674 467 704 435 727 418C750 400 777 383 801 371C825 360 847 353 871 348C895 343 926 341 945 339C964 338 971 337 986 339C1001 340 1011 339 1034 346C1057 353 1109 375 1124 381',
  'M662 610C672 600 697 569 719 553C742 536 773 521 799 510C824 499 847 492 871 487C896 481 926 479 945 478C964 476 971 477 986 479C1001 480 1010 479 1034 485C1058 492 1116 512 1132 518',
  'M658 751C667 742 692 715 716 699C739 684 773 669 799 659C824 649 847 645 871 640C896 635 926 632 945 630C964 629 970 628 986 629C1001 630 1013 630 1038 636C1063 642 1119 661 1135 666',
]

/** Balcony tower: slab edges, corner and floor bands. */
const TOWER = [
  'M1276 250C1279 245 1286 228 1294 220C1302 211 1312 205 1322 199C1332 194 1343 190 1354 187C1365 185 1379 182 1388 183C1396 184 1402 193 1405 195',
  'M1271 310C1273 302 1277 278 1283 265C1290 252 1299 240 1308 231C1317 222 1328 217 1340 212C1351 207 1367 203 1378 201C1389 200 1401 204 1406 204',
  'M1294 423C1296 418 1301 402 1308 394C1315 386 1326 379 1336 374C1347 369 1360 365 1371 363C1383 361 1396 360 1405 363C1413 365 1421 377 1424 380',
  'M1287 493C1289 485 1293 457 1299 444C1305 431 1312 423 1322 415C1332 408 1344 402 1357 398C1371 394 1392 392 1403 392C1414 391 1421 395 1424 396',
  'M1313 609C1316 604 1322 587 1329 579C1337 570 1347 563 1357 558C1368 554 1378 550 1393 549C1407 549 1431 549 1442 554C1453 559 1457 575 1459 580',
  'M1306 669C1308 662 1312 638 1319 627C1325 615 1333 608 1343 601C1354 595 1365 589 1382 587C1399 585 1434 590 1444 590',
  'M1334 808C1336 804 1341 794 1347 789C1353 783 1360 779 1369 774C1378 770 1388 766 1400 764C1412 761 1433 758 1444 758C1455 758 1462 763 1466 764',
  'M1326 870C1328 865 1331 850 1338 842C1344 833 1352 826 1362 819C1373 813 1390 807 1403 804C1417 801 1432 800 1444 801C1455 801 1467 805 1472 806',
  'M1353 1029C1356 1026 1362 1016 1369 1011C1376 1005 1381 1000 1394 996C1406 992 1428 988 1444 987C1459 986 1480 991 1488 992',
  'M1345 1101C1347 1096 1349 1079 1356 1070C1363 1061 1375 1053 1388 1048C1400 1042 1415 1039 1431 1038C1448 1036 1478 1036 1488 1036',
  'M1466 0C1472 48 1489 166 1504 285C1519 404 1541 592 1557 715C1573 838 1586 918 1601 1020C1616 1122 1639 1278 1647 1330',
  'M1405 0L1462 300',
  'M1431 359L1504 290L1601 392',
  'M1477 784L1558 713L1673 810',
  'M1505 1017L1595 948L1699 1046',
  'M1658 0L1745 119',
]

/** Left block: parapet, floor bands and front corner. */
const LEFT_BLOCK = [
  'M281 101C293 108 322 125 350 142C378 160 417 184 450 206C483 228 515 254 550 276C585 298 640 328 658 338',
  'M216 278C228 284 257 301 288 319C318 338 365 365 400 386C435 407 472 429 500 446C528 463 558 481 570 488',
  'M197 444C212 452 254 471 288 488C321 505 365 529 400 548C435 566 474 585 500 599C526 612 547 625 556 630',
  'M225 139C220 164 206 231 197 288C188 344 180 418 169 475C158 532 136 604 130 630',
]

/** The big arch, its two ribs and struts. */
const ARCH = [
  'M617 885C621 879 627 864 642 849C657 834 684 810 705 795C726 780 746 772 767 762C788 752 809 744 830 737C851 730 871 725 892 721C913 717 934 716 955 715C976 714 996 716 1017 718C1038 720 1058 721 1080 726C1102 731 1138 744 1150 747',
  'M725 1010C732 1003 753 980 767 968C781 956 795 948 811 940C827 932 842 926 861 921C880 916 903 911 924 909C945 907 965 908 986 909C1007 910 1026 910 1049 916C1072 922 1114 938 1127 943',
  'M774 1056C783 1050 810 1030 830 1020C850 1010 871 1000 892 995C913 990 934 989 955 989C976 989 997 990 1017 993C1037 996 1067 1007 1077 1010',
  'M735 806L792 939L827 1009',
  'M1011 743L998 899L989 978',
]

/** Start delay and draw time (seconds) for line `i` of a group. */
const timing = (start: number, step: number, duration: number, i: number): CSSProperties => ({
  animationDelay: `${(start + step * i).toFixed(2)}s`,
  animationDuration: `${duration}s`,
})

/**
 * Same box and crop as the photo behind it (background-size: cover, centred),
 * so the lines stay on the building at every screen size.
 */
function Layer({ className, children }: { className: string; children: ReactNode }) {
  return (
    <svg className={className} viewBox="0 0 1920 1441" preserveAspectRatio="xMidYMid slice" focusable="false">
      {children}
    </svg>
  )
}

type Props = {
  /** The photo being traced. Drawing waits until it has loaded. */
  photo: string
  /** Called once the lines have faded out, or if the photo cannot load. */
  onDone: () => void
}

export function HeroTrace({ photo, onDone }: Props) {
  const [ready, setReady] = useState(false)
  const done = useRef(onDone)

  useEffect(() => {
    done.current = onDone
  }, [onDone])

  useEffect(() => {
    let active = true
    const image = new Image()
    image.src = photo
    image.decode().then(
      () => active && setReady(true),
      () => active && done.current(),
    )
    return () => {
      active = false
    }
  }, [photo])

  if (!ready) return null

  const onAnimationEnd = (event: AnimationEvent<HTMLDivElement>) => {
    // Each line's animation bubbles up too; only the final fade counts.
    if (event.target === event.currentTarget) done.current()
  }

  return (
    <div className="hero-trace" aria-hidden="true" onAnimationEnd={onAnimationEnd}>
      <Layer className="trace-lines">
        {FACADE.map((d, i) => (
          <path key={d} d={d} pathLength={1} style={timing(0.2, 0.11, 1, i)} />
        ))}
        {TOWER.map((d, i) => (
          <path key={d} d={d} pathLength={1} style={timing(0.4, 0.06, 0.8, i)} />
        ))}
        {LEFT_BLOCK.map((d, i) => (
          <path key={d} d={d} pathLength={1} style={timing(0.6, 0.15, 1, i)} />
        ))}
      </Layer>
      {/* The arch is its own layer so it can stay brighter behind the headline. */}
      <Layer className="trace-arch">
        {ARCH.map((d, i) => (
          <path key={d} d={d} pathLength={1} style={timing(1.6, 0.16, 0.9, i)} />
        ))}
      </Layer>
    </div>
  )
}
