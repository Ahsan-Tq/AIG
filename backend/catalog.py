"""Local chamber catalogue. IDs are stable across experiments."""
GROUPS = ["Everyday", "Nature", "Science & physics", "Space & astronomy", "Knowledge & technology"]
# Name | local icon | silhouette description | relative height | interaction
ROWS = """Chair|Armchair|backrest and seat on legs|65|push
Table|Table2|broad surface on four legs|72|push
Mirror|RectangleVertical|upright polished silver panel|80|inspect
Desk lamp|LampDesk|angled stem and shaded lens|46|activate
Clock|Clock|round dial with two hands|34|inspect
Cushion|Pillow|soft square fabric pad|27|push
Lockbox|Vault|hinged metal case|36|open
Cup|Coffee|small hollow vessel with handle|22|push
Ball|Volleyball|round rubber sphere|27|push
Key|KeyRound|small toothed steel shaft|16|push
Potted plant|Sprout|broad leaves growing from soil|50|inspect
Twig|GitBranch|forked strip of bark|24|push
Flower|Flower2|petals around a stem|39|inspect
Seed|Bean|small oval husk|12|push
Rock|Mountain|rough angular stone|32|push
Water|Droplets|clear rippling liquid|25|inspect
Sand|Waves|heap of fine grains|24|inspect
Butterfly|Bug|fluttering paired wings|20|inspect
Cat|Cat|fur and pointed ears|38|inspect
Bird|Bird|feathers and beak|24|inspect
Magnet|Magnet|curved iron bar with paired poles|29|activate
Pendulum|Timer|suspended bob on a pivot|66|push
Glass prism|Triangle|transparent triangular wedge|26|inspect
Microscope|Microscope|angled eyepiece above a stage|45|inspect
Battery|BatteryFull|metal cell with two terminals|20|push
Ice cube|IceCreamBowl|translucent cold block|21|inspect
Flame|Flame|flickering luminous plume|35|inspect
Light bulb|Lightbulb|glass bulb with metal base|26|activate
Weighing scale|Scale|balanced pans on a beam|43|inspect
Compass|Compass|dial with a pivoting needle|21|inspect
Black hole anomaly|Orbit|dark core surrounded by a bright disk|68|inspect
Earth model|Earth|globe marked with continents|46|inspect
Moon model|Eclipse|pale cratered sphere|30|inspect
Sun model|Sun|bright spherical emitter|47|activate
Saturn model|Orbit|ringed globe on a stand|45|inspect
Asteroid|Gem|pitted irregular body|34|push
Comet model|Sparkles|rocky core with a long tail|37|inspect
Miniature satellite|Satellite|metal body with panel wings|36|inspect
Miniature rocket|Rocket|pointed cylinder with fins|46|inspect
Telescope|Telescope|long optical tube on a tripod|61|inspect
Book|BookOpen|bound leaves of printed paper|27|read
Newspaper|Newspaper|folded printed columns|28|read
Folded world map|Map|creased sheet with coastlines|34|read
Computer|Monitor|display above a stand|53|activate
Mobile phone|Smartphone|small glass-faced rectangle|21|activate
Camera|Camera|housing with a circular lens|25|activate
Radio|Radio|speaker grille and tuning dial|33|activate
Miniature robot|Bot|small articulated metal figure|34|activate
Speaker|Speaker|cabinet with two cones|42|activate
Calculator|Calculator|keypad below a numeric display|24|activate"""
CATALOG = {}
for i, row in enumerate(ROWS.splitlines()):
    name, icon, appearance, size, action = row.split("|")
    CATALOG[name] = dict(name=name, template=name.lower().replace(" ", "-"), icon=icon,
                         category=GROUPS[i//10], appearance=appearance, size=int(size), action=action)
