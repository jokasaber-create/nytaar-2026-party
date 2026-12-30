'use strict';

const DEFAULT_CONTENT = {
  "timelineEvents": [
    {
      "id": "t01",
      "date": "2026-01-03",
      "displayDate": "3. januar",
      "title": "USA fanger Venezuelas præsident Nicolás Maduro",
      "category": "Verden",
      "fact": "Maduro og hans hustru blev fløjet til New York for at stå over for føderale anklager."
    },
    {
      "id": "t02",
      "date": "2026-01-17",
      "displayDate": "17. januar",
      "title": "Massive \"Hands off Greenland\"-demonstrationer i Danmark og Nuuk",
      "category": "Danmark",
      "fact": "Tusindvis deltog i samtidige demonstrationer i bl.a. København, Aarhus og Nuuk."
    },
    {
      "id": "t03",
      "date": "2026-01-20",
      "displayDate": "20. januar",
      "title": "Femern Bælt-tunnelen meldes forsinket til 2031",
      "category": "Danmark",
      "fact": "Endnu en udskydelse af det enorme tunnelprojekt mellem Danmark og Tyskland."
    },
    {
      "id": "t04",
      "date": "2026-01-21",
      "displayDate": "21. januar",
      "title": "Strømafbrydelse mørklægger hele Bornholm efter kabelbrud",
      "category": "Danmark",
      "fact": "En teknisk fejl i et søkabel kappede midlertidigt strømmen til hele øen."
    },
    {
      "id": "t05",
      "date": "2026-01-31",
      "displayDate": "31. januar",
      "title": "Copenhagen Winter Jazz Festival fejrer 25-årsjubilæum",
      "category": "Kultur",
      "fact": "Jubilæumsudgaven samlede jazzfans på spillesteder over hele landet."
    },
    {
      "id": "t06",
      "date": "2026-02-01",
      "displayDate": "1. februar",
      "title": "Danmark vinder EM-guld i herrehåndbold i Herning",
      "category": "Sport",
      "fact": "Finalesejr over Tyskland – OL-, VM- og EM-mestre på samme tid!"
    },
    {
      "id": "t07",
      "date": "2026-02-06",
      "displayDate": "6. februar",
      "title": "Vinter-OL 2026 i Milano-Cortina åbnes officielt",
      "category": "Sport",
      "fact": "Åbningsceremonien satte gang i legene i Norditalien, som varede fra 6. til 22. februar."
    },
    {
      "id": "t08",
      "date": "2026-02-08",
      "displayDate": "8. februar",
      "title": "Super Bowl LX: Seahawks slår Patriots 29–13",
      "category": "Sport",
      "fact": "Seattle fik omsider revanche mod New England."
    },
    {
      "id": "t09",
      "date": "2026-02-15",
      "displayDate": "15. februar",
      "title": "Norsk skiskytte tilstår utroskab på live-tv ved Vinter-OL",
      "category": "Sport & drama",
      "fact": "Sturla Holm Lægreids interview efter bronzemedaljen i Milano-Cortina gik verden rundt."
    },
    {
      "id": "t10",
      "date": "2026-02-26",
      "displayDate": "26. februar",
      "title": "Folketingsvalget 2026 udskrives i Danmark",
      "category": "Danmark",
      "fact": "Valgkampen gik i gang forud for valgdagen den 24. marts."
    },
    {
      "id": "t11",
      "date": "2026-03-15",
      "displayDate": "15. marts",
      "title": "\"One Battle After Another\" vinder Oscar for bedste film",
      "category": "Kultur",
      "fact": "Den 98. Oscar-uddeling hyldede Paul Thomas Andersons storfilm."
    },
    {
      "id": "t12",
      "date": "2026-03-24",
      "displayDate": "24. marts",
      "title": "Folketingsvalg i Danmark",
      "category": "Danmark",
      "fact": "Danskerne gik til stemmeurnerne og satte gang i lange regeringsforhandlinger."
    },
    {
      "id": "t13",
      "date": "2026-04-01",
      "displayDate": "1. april",
      "title": "NASA opsender den bemandede månemission Artemis II",
      "category": "Videnskab",
      "fact": "Missionen fløj omkring månen og vendte tilbage den 11. april 2026."
    },
    {
      "id": "t14",
      "date": "2026-05-15",
      "displayDate": "15. maj",
      "title": "Præsident Trump og Xi Jinping mødes til topmøde i Beijing",
      "category": "Verden",
      "fact": "Topmødet fokuserede på handel, teknologi og internationale spændinger."
    },
    {
      "id": "t15",
      "date": "2026-05-16",
      "displayDate": "16. maj",
      "title": "Bulgarien vinder Eurovision i Wien med \"Bangaranga\"",
      "category": "Kultur",
      "fact": "Sangerinden DARA gav Bulgarien landets allerførste Eurovision-triumf."
    },
    {
      "id": "t16",
      "date": "2026-05-30",
      "displayDate": "30. maj",
      "title": "UEFA Champions League-finalen spilles i Budapest",
      "category": "Sport",
      "fact": "Puskás Aréna dannede ramme om årets største europæiske klubkamp."
    },
    {
      "id": "t17",
      "date": "2026-06-03",
      "displayDate": "3. juni",
      "title": "Regeringen Mette Frederiksen III præsenteres",
      "category": "Danmark",
      "fact": "En ny mindretalsregering bestående af S, SF, M og RV."
    },
    {
      "id": "t18",
      "date": "2026-06-11",
      "displayDate": "11. juni",
      "title": "VM i fodbold 2026 fløjtes i gang i Nordamerika",
      "category": "Sport",
      "fact": "Historisk første VM med 48 lande – afholdt i USA, Canada og Mexico."
    },
    {
      "id": "t19",
      "date": "2026-06-18",
      "displayDate": "18. juni",
      "title": "Heartland Festival åbner ved Egeskov Slot på Fyn",
      "category": "Kultur",
      "fact": "Tre dage med livemusik, talks, kunst og mad i slotsparken."
    },
    {
      "id": "t20",
      "date": "2026-06-24",
      "displayDate": "24. juni",
      "title": "Copenhell fyrer op for rock og metal på Refshaleøen",
      "category": "Kultur",
      "fact": "Danmarks største rock- og metalfestival samlede tusindvis af sortklædte fans."
    },
    {
      "id": "t21",
      "date": "2026-06-27",
      "displayDate": "27. juni",
      "title": "Roskilde Festival 2026 åbner pladsen",
      "category": "Kultur",
      "fact": "Nordeuropas største musik- og campingfestival kørte frem til 4. juli."
    },
    {
      "id": "t22",
      "date": "2026-07-04",
      "displayDate": "4. juli",
      "title": "Tour de France 2026 skydes i gang med Grand Départ i Barcelona",
      "category": "Sport",
      "fact": "Feltet rullede ud på tre hårde uger mod Paris."
    },
    {
      "id": "t23",
      "date": "2026-07-12",
      "displayDate": "12. juli",
      "title": "Wimbledon 2026 afgøres i London",
      "category": "Sport",
      "fact": "Den klassiske græsturnering ved All England Club sluttede efter to ugers tennis."
    },
    {
      "id": "t24",
      "date": "2026-07-19",
      "displayDate": "19. juli",
      "title": "Spanien vinder VM i fodbold 2026 i Nordamerika",
      "category": "Sport",
      "fact": "Finalesejr på 1–0 over Argentina efter forlænget spilletid."
    },
    {
      "id": "t25",
      "date": "2026-07-26",
      "displayDate": "26. juli",
      "title": "Tadej Pogačar vinder Tour de France for 5. gang",
      "category": "Sport",
      "fact": "Jonas Vingegaard måtte desværre udgå efter styrt på 15. etape."
    },
    {
      "id": "t26",
      "date": "2026-08-12",
      "displayDate": "12. august",
      "title": "Stor solformørkelse dækker over 80 % af solen i Danmark",
      "category": "Danmark",
      "fact": "Den største solformørkelse over Danmark i over 10 år."
    },
    {
      "id": "t27",
      "date": "2026-08-15",
      "displayDate": "15. august",
      "title": "Copenhagen Pride Parade fylder Københavns gader",
      "category": "Kultur",
      "fact": "Højdepunktet på årets Copenhagen Pride Week fra 8. til 16. august."
    },
    {
      "id": "t28",
      "date": "2026-08-28",
      "displayDate": "28. august",
      "title": "Haakon VIII bliver ny konge af Norge",
      "category": "Nordisk",
      "fact": "Tronskifte i Norge efter kong Harald V’s død."
    },
    {
      "id": "t29",
      "date": "2026-09-30",
      "displayDate": "30. september",
      "title": "Regeringen præsenterer den nye \"grisetrepart\" om landbrug og dyrevelfærd",
      "category": "Danmark",
      "fact": "Aftalen skulle forene bedre dyrevelfærd og miljøkrav med hensynet til landbruget."
    },
    {
      "id": "t30",
      "date": "2026-10-15",
      "displayDate": "15. oktober",
      "title": "Manchester City findes skyldig i økonomiske regelbrud",
      "category": "Sport",
      "fact": "En af de mest markante disciplinærsager i Premier Leagues historie."
    },
    {
      "id": "t31",
      "date": "2026-11-03",
      "displayDate": "3. november",
      "title": "Amerikansk midtvejsvalg: Demokraterne vinder Kongressen",
      "category": "Verden",
      "fact": "Midtvejsvalget ændrede magtbalancen i både Senatet og Repræsentanternes Hus."
    },
    {
      "id": "t32",
      "date": "2026-11-12",
      "displayDate": "12. november",
      "title": "Politisk aftale om ny dansk skattereform indgås",
      "category": "Danmark",
      "fact": "Reformen bød blandt andet på skattelettelser og grønnere transportincitamenter."
    },
    {
      "id": "t33",
      "date": "2026-11-15",
      "displayDate": "15. november",
      "title": "Den endelige danske finanslovsaftale for 2027 falder på plads",
      "category": "Danmark",
      "fact": "Fokus på velfærd, sikkerhed og grøn omstilling."
    },
    {
      "id": "t34",
      "date": "2026-12-11",
      "displayDate": "11. december",
      "title": "\"Menneskeskabt\" kåres til Årets Ord 2026 i Danmark",
      "category": "Danmark",
      "fact": "Udvalgt af Dansk Sprognævn og DR som årets mest tidstypiske ord."
    },
    {
      "id": "t35",
      "date": "2026-12-15",
      "displayDate": "15. december",
      "title": "Regeringen lancerer en ny stor dansk cyberpakke",
      "category": "Danmark",
      "fact": "Pakken skal styrke Danmarks forsvar mod digitale angreb i de kommende år."
    }
  ],
  "whoInRoomPrompts": [
    "Hvem her ville have bedst chance for at vinde Hunger Games?",
    "Hvem her ville være den suverænt farligste Forræder i \"Forræder\"?",
    "Hvem her ville ryge ud som den allerførste i \"Forræder\" – uanset om de var loyale eller ej?",
    "Hvem her ville være bedst til at skjule et mord og slippe afsted med det?",
    "Hvem her ville knække hurtigst under et politiafhør – selv hvis de var helt uskyldige?",
    "Hvem her har størst potentiale til at starte en kult ved et uheld?",
    "Hvem her ville kunne planlægge og gennemføre et vellykket bankrøveri?",
    "Hvem her ligner mest én, der lever et hemmeligt dobbeltliv?",
    "Hvem her ville ofre resten af gruppen først for selv at overleve en zombie-apokalypse?",
    "Hvem her ville styre smugleriet i fængslet allerede efter 2 uger?",
    "Hvem her ville hurtigst stikke sine nærmeste venner i ryggen for 10 millioner kroner?",
    "Hvem her kunne være lejemorder uden at miste nattesøvnen over det?",
    "Hvem her ville have størst chance for at snyde en løgnedetektor?",
    "Hvem her ville først foreslå kannibalisme efter et flystyrt i Andesbjergene?",
    "Hvem her ville være den mest nådesløse diktator, hvis de fik absolut magt i 48 timer?",
    "Hvem her kunne ende i en Netflix true-crime-dokumentar – som hovedmistænkt?",
    "Hvem her må man for alt i verden ikke sætte til at forhandle med en gidseltager?",
    "Hvem her ville være farligst at give koderne til atomvåbnene på en dårlig mandag?",
    "Hvem her ligner én, der ikke ville gøre en flue fortræd – men helt klart godt kunne?",
    "Hvem her ville du ringe til kl. 03:00 med beskeden: \"Tag en skovl med, ingen spørgsmål\"?",
    "Hvem her ville først skifte side og hjælpe rumvæsenerne under en invasion?",
    "Hvem her står mest sandsynligt allerede på en eller anden overvågningsliste?",
    "Hvem her kunne blive taget på fersk gerning i et indbrud og overbevise politiet om, at de selv bor der?",
    "Hvem her kunne uden at ryste på hånden fyre 200 mennesker på et Zoom-møde lige før jul?",
    "Hvem her ville dø på dag 2 på en øde ø på grund af rent overmod?",
    "Hvem her kunne finde på at fake sin egen død bare for at slippe ud af en akavet samtale?",
    "Hvem her har størst chance for at have et falsk pas og 20.000 kr. i kontanter gemt et sted?",
    "Hvem her ville være bedst til at afpresse en politiker?",
    "Hvem her ville hurtigst blive bandlyst fra et kasino i Las Vegas?",
    "Hvem her bærer nag i 15 år og venter tålmodigt på den perfekte hævn?",
    "Hvem her kunne bluffe sig ind i et job som hjernekirurg og klare første uge?",
    "Hvem her ville hurtigst danne en hemmelig alliance i det her rum, hvis der var 1 mio. kr. på højkant?",
    "Hvem her ender først på forsiden af Ekstra Bladet med en sort bjælke over øjnene?",
    "Hvem her ville ved et uheld starte en international diplomatisk krise på en helt almindelig ferie?",
    "Hvem her ville først blive korrupt, hvis de fik adgang til en foreningskasse på 500.000 kr.?",
    "Hvem her holder masken bedst, mens alting brænder ned omkring dem?",
    "Hvem her kunne sælge falsk kunst til en milliardær for 2 millioner kroner?",
    "Hvem her kunne finde på at testamentere alt til en vildtfremmed bare for at starte en familiekrig?",
    "Hvem her ligner mest en James Bond-skurk, der bare mangler en hvid kat på skødet?",
    "Hvem her er den absolut værste person i rummet at få som fjende?"
  ],
  "hotTakePrompts": [
    "Det er helt okay at ghoste nogen efter én virkelig dårlig date.",
    "Hvis du finder 5.000 kr. i en kuvert på gaden uden noget navn på, bør du bare beholde dem.",
    "De fleste venskaber fra folkeskolen og gymnasiet lever kun på nostalgi – man ville ikke vælge hinanden i dag.",
    "At pynte godt på sit CV er helt legitimt – kan arbejdsgiveren ikke gennemskue det til samtalen, er det deres egen hovedpine.",
    "Når en vennegruppe spiser ude, bør man bare dele regningen lige – uanset hvem der fik en forret eller en drink ekstra.",
    "Hvis en ven er sin partner utro, skal man IKKE sladre – det er deres eget problem.",
    "Penge gør faktisk folk markant lykkeligere – alt andet er noget folk uden penge siger.",
    "Det er helt fair at tjekke sin partners telefon, hvis man har en konkret mistanke.",
    "Mindst 90 % af alle mennesker ville snyde i skat, hvis der var nul risiko for at blive opdaget.",
    "Forældrekøb burde forbydes ved lov – det smadrer boligmarkedet for alle uden rige forældre.",
    "Det er helt i orden at melde sig syg med influenza, bare fordi man ikke orker arbejdet den dag.",
    "Det er et svigt at sende screenshots af en samtale med sin kæreste til vennerne, selv når man bare vil have et råd.",
    "Det er helt okay stille og roligt at droppe en ven, der aldrig selv tager initiativ, uden at tage \"snakken\".",
    "Bryllupper uden børn er objektivt set bedre bryllupper.",
    "Efter to år udløber fredningen – så må man godt date en vens eks.",
    "Når man har fast fuldtidsjob, er det simpelthen flabet at bede sine venner om at slæbe en sofa op på 4. sal – betal et flyttefirma.",
    "Hvide løgne er helt nødvendige for at få både parforhold og venskaber til at overleve.",
    "Man mister sympatien for folk, der brokker sig over deres job i 3 år uden nogensinde at sige op.",
    "Man bør aldrig låne penge ud til venner – heller ikke 2.000 kr. i en nødsituation.",
    "Man har lov til at skære kontakten til et familiemedlem, bare fordi man ikke kan lide dem som person – de behøver ikke have gjort noget utilgiveligt.",
    "Man må gerne aflyse en aftale samme dag, bare fordi man er flad i hovedet og hellere vil blive hjemme på sofaen.",
    "Hvis ens kæreste har en kollega, de deler alt privat med og skriver med efter fyraften, har man ret til at bede dem skrue ned for kontakten.",
    "Folk der vælger børn fra, lever i gennemsnit et lykkeligere liv end folk med børn.",
    "Det er rent hykleri at gå op i klimaet, hvis man stadig flyver sydpå på ferie hvert eneste år.",
    "Det er 100 % okay at lægge flysædet helt tilbage – også selvom personen bagved brokker sig.",
    "Man har ikke pligt til at redde sine søskende eller forældre økonomisk, bare fordi man selv klarer sig godt.",
    "Vores generation går for hurtigt i terapi for problemer, man bare burde tale igennem med sine venner.",
    "Sladder er faktisk limen i en god vennekreds – folk der påstår, de hader det, lyver.",
    "Hvis selvbetjeningskassen misser en vare til 40 kr., skal man IKKE gå tilbage og betale for den.",
    "Hvis du synes, en nær vens nye kæreste er et dårligt match, bør du sige det lige ud – uanset om du er blevet spurgt.",
    "Man kan ikke være rigtige venner med en eks – den ene håber altid på mere.",
    "Folk der tager til den anden side af jorden for at \"finde sig selv\" kommer bare hjem med nye tatoveringer.",
    "At stemme stik modsat politisk er en helt reel grund til at droppe en ellers god date.",
    "Hvis man hænger en seddel i opgangen i god tid, må naboerne bare leve med høj musik til kl. 02 i weekenden.",
    "Et enkelt fuldekys på en bytur bør ikke automatisk smadre et langt forhold.",
    "Der er intet galt i at pakke en ubrugt gave ind og give den videre, som om man selv har købt den.",
    "Det er ikke snyd at bruge ChatGPT til sine første beskeder på en datingapp – det svarer jo bare til at spørge en ven til råds.",
    "Man kan godt dømme folk ud fra deres nærmeste venner – man hænger altså ikke sammen med idioter ved et tilfælde.",
    "Intet emne bør være forbudt at lave jokes om i en lukket vennekreds.",
    "Efter man er fyldt 30, bør man aldrig nogensinde sove i en 12-sengs sovesal på et hostel."
  ],
  "trueFalseItems": [
    {
      "id": "tf01",
      "headline": "En spøgefugl satte \"Voice-Activated\"-klistermærker på håndtørrere på en pub i England – og gæsterne stod og råbte ad dem.",
      "isTrue": true,
      "fact": "Sandt! Pubben i York syntes, det var så sjovt, at de udlovede en gratis øl til spøgefuglen."
    },
    {
      "id": "tf02",
      "headline": "En taco-sælger i Mexico lavede frisk salsa i elselskabets egen stikkontakt i protest mod strømafbrydelser.",
      "isTrue": true,
      "fact": "Sandt! Han tog sin blender med ind på kontoret og truede med at tage vaskemaskinen med næste gang."
    },
    {
      "id": "tf03",
      "headline": "En japansk makakunge ved navn Punch gik viralt verden over, fordi den nægtede at give slip på sit tøjdyr.",
      "isTrue": true,
      "fact": "Sandt! Millioner af mennesker fulgte den lille abe fra Ichikawa City Zoo."
    },
    {
      "id": "tf04",
      "headline": "En undervandsdrone filmede for første gang nogensinde en levende goblinhaj i dens naturlige miljø på dybhavet.",
      "isTrue": true,
      "fact": "Sandt! Dronen Hercules fik den på video omkring 2 km nede i Tongagraven i Stillehavet."
    },
    {
      "id": "tf05",
      "headline": "En norsk skiskytte tilstod utroskab på direkte TV lige efter at have vundet bronzemedalje ved Vinter-OL.",
      "isTrue": true,
      "fact": "Sandt! Sturla Holm Lægreids sejrsinterview blev et af årets mest delte klip."
    },
    {
      "id": "tf06",
      "headline": "En odder tømte en britisk pensionists havedam for prydfisk til ca. 13.000 kr. og efterlod kun én \"traumatiseret\" koi-karpe.",
      "isTrue": true,
      "fact": "Sandt! Odderen sneg sig forbi nettet og holdt sin egen eksklusive sushifest."
    },
    {
      "id": "tf07",
      "headline": "En italiensk grundejer tog ca. 280 kr. i entré til et \"nyfundet romersk amfiteater\" bygget af beton og papmaché – og fik 5 stjerner på TripAdvisor.",
      "isTrue": true,
      "fact": "Sandt! Manden påstod endda, at Julius Cæsar og Kleopatra havde besøgt stedet."
    },
    {
      "id": "tf08",
      "headline": "Australske forskere udstyrede 8 cm store kakerlakker med bittesmå kameraer (\"paraborgs\") til at finde overlevende i murbrokker.",
      "isTrue": true,
      "fact": "Sandt! De fjernstyrede insekter er designet til redningsaktioner i snævre sammenstyrtede bygninger."
    },
    {
      "id": "tf09",
      "headline": "Fysikere sendte en besked direkte gennem en massiv murstensvæg udelukkende ved hjælp af tyngdekraft – uden radiosignaler.",
      "isTrue": true,
      "fact": "Sandt! Ved at flytte en tung modvægt op og ned i en gammel elevatorskakt skabte de bittesmå ændringer i tyngdekraften, som blev aflæst på den anden side."
    },
    {
      "id": "tf10",
      "headline": "To hungorillaer samarbejdede som en \"levende stige\", hvor den ene bar den anden på ryggen for at nå mad højt oppe.",
      "isTrue": true,
      "fact": "Sandt! Forskere kaldte det et imponerende eksempel på spontan brug af redskaber og samarbejde."
    },
    {
      "id": "tf11",
      "headline": "I Florida eksperimenterede lokale pizzasteder med grøn leguan som fyld for at sætte fokus på den invasive øgleart.",
      "isTrue": true,
      "fact": "Sandt! Florida har længe haft et kæmpe problem med alt for mange grønne leguaner i naturen."
    },
    {
      "id": "tf12",
      "headline": "I Detroit måtte politiet indfange løsgående heste, som forsøgte at stige på en bybus i myldretiden.",
      "isTrue": true,
      "fact": "Sandt! Passagererne fik en noget uventet bustur den dag."
    },
    {
      "id": "tf13",
      "headline": "En minister i Bangladesh købte en viral albino-vandbøffel med kælenavnet \"Donald Trump\" for at redde den og sende den i zoo.",
      "isTrue": true,
      "fact": "Sandt! Bøflen var blevet så stor en internetstjerne med sit lyse hår, at der samlede sig hele folkemængder."
    },
    {
      "id": "tf14",
      "headline": "En excentrisk restaurant i New Jersey anmeldte tyveriet af sin mest særprægede udsmykning: en historisk hvalrosknogle fra væggen.",
      "isTrue": true,
      "fact": "Sandt! Politiet måtte efterlyse en ganske usædvanlig souvenir."
    },
    {
      "id": "tf15",
      "headline": "Amfibiefly blev prøvefløjet i Danmark for at teste nye ruter til Læsø.",
      "isTrue": true,
      "fact": "Sandt! Et fly, der kan lande på både vand og asfalt, blev testet på danske ø-ruter."
    },
    {
      "id": "tf16",
      "headline": "De danske håndboldherrer sad samtidig på både OL-, VM- og EM-tronen efter finalesejren i Boxen i Herning.",
      "isTrue": true,
      "fact": "Sandt! En historisk dansk trippel på herresiden."
    },
    {
      "id": "tf17",
      "headline": "Over 60 offentlige arrangementer i Danmark samlede folk til at se årets største solformørkelse.",
      "isTrue": true,
      "fact": "Sandt! Månen dækkede størstedelen af solen set fra Danmark."
    },
    {
      "id": "tf18",
      "headline": "For første gang nogensinde blev et VM i fodbold delt mellem tre værtslande.",
      "isTrue": true,
      "fact": "Sandt! USA, Canada og Mexico deltes om værtskabet for turneringen med 48 hold."
    },
    {
      "id": "tf19",
      "headline": "Københavns Kommune indførte en hastighedsgrænse på 15 km/t for ladcykler på Nørrebrogade.",
      "isTrue": false,
      "fact": "Opdigtet! Men det føles mistænkeligt meget som noget, der kunne stå på næste kommunale dagsorden."
    },
    {
      "id": "tf20",
      "headline": "IKEA testede en pantordning på sine blå FRAKTA-poser i Danmark, hvor kunderne kan få 5 kr. retur ved at aflevere dem i varehuset.",
      "isTrue": false,
      "fact": "Opdigtet! Der er stadig ingen pant på FRAKTA-poser – men med en nypris på 7 kr. havde det faktisk været en ret skarp byttehandel."
    },
    {
      "id": "tf21",
      "headline": "EU vedtog nye regler, der kræver, at alle nye eltandbørster solgt i Europa skal kunne oplades med USB-C.",
      "isTrue": false,
      "fact": "Opdigtet! Eltandbørster er faktisk fortsat undtaget fra USB-C-kravet, fordi de bruges i våde badeværelser."
    },
    {
      "id": "tf22",
      "headline": "FynBus indførte et forsøg med stillekupéer i Odenses bybusser om mandagen.",
      "isTrue": false,
      "fact": "Opdigtet! Men ærligt talt ville det være et stærkt forslag til en mandag morgen i myldretiden."
    },
    {
      "id": "tf23",
      "headline": "Spotify testede et nyt tillæg på 19 kr. om måneden, som lader Premium-brugere skjule alle anbefalinger til podcasts på forsiden.",
      "isTrue": false,
      "fact": "Opdigtet! Men dømmer man ud fra klagefeltet på nettet, ville halvdelen af brugerne have betalt det med glæde."
    },
    {
      "id": "tf24",
      "headline": "En færge mellem Göteborg og Frederikshavn blev forsinket i over to timer, fordi en lastbil med elløbehjul udløste røgdetektoren på bildækket.",
      "isTrue": false,
      "fact": "Opdigtet! Der gik aldrig nogen alarm på bildækket – men med tidens batteridebat lyder den næsten lidt for sandsynlig."
    },
    {
      "id": "tf25",
      "headline": "Ordet \"skærmfaste\" blev kåret til Årets Ord 2026 i Danmark foran \"menneskeskabt\".",
      "isTrue": false,
      "fact": "Opdigtet! Det var faktisk \"menneskeskabt\", der løb med titlen som Årets Ord."
    },
    {
      "id": "tf26",
      "headline": "IFAB vedtog, at spillere ved straffespark ikke længere må lave et ophold i tilløbet for at finte målmanden.",
      "isTrue": false,
      "fact": "Opdigtet! Man må stadig sætte farten ned og lave små ophold i selve tilløbet – det er kun ulovligt at finte sparket, når tilløbet er slut."
    },
    {
      "id": "tf27",
      "headline": "Tivoli testede en særlig \"voksenaften\" hver onsdag efter kl. 20, hvor forlystelserne kun var åbne for gæster over 18 år.",
      "isTrue": false,
      "fact": "Opdigtet! I Tivoli regnes man faktisk stadig som voksen på billetten, lige så snart man fylder otte år."
    },
    {
      "id": "tf28",
      "headline": "PostNord indførte et nyt gebyr på 29 kr., hvis man bestiller hjemmelevering uden at være hjemme, når buddet ringer på.",
      "isTrue": false,
      "fact": "Opdigtet! Ellers ville halvdelen af Danmark nok have mistet formuen på beskeden \"Vi traf dig desværre ikke hjemme\"."
    },
    {
      "id": "tf29",
      "headline": "MobilePay testede et gebyr på 2 kr. for betalingsanmodninger under 25 kr. mellem private brugere.",
      "isTrue": false,
      "fact": "Opdigtet! Det er stadig helt gratis at sende en smålig anmodning på 17 kr. for én banan."
    },
    {
      "id": "tf30",
      "headline": "Den Internationale Olympiske Komité satte padel på den officielle bruttoliste over nye sportsgrene til Sommer-OL i Brisbane i 2032.",
      "isTrue": false,
      "fact": "Opdigtet! Padel har endnu ikke fået en plads på OL-listen – så der er ingen grund til at købe et dyrere bat helt endnu."
    },
    {
      "id": "tf31",
      "headline": "DSB indførte et nyt gebyr på 25 kr., hvis man sætter sin taske på sædet ved siden af sig i myldretiden.",
      "isTrue": false,
      "fact": "Opdigtet! Det er stadig kun det passive-aggressive sideblik, der straffer dig."
    },
    {
      "id": "tf32",
      "headline": "Bosch præsenterede en ny brødrister med indbygget kamera, som selv genkender brødtypen og stopper ristningen i rette øjeblik.",
      "isTrue": false,
      "fact": "Opdigtet! Det lyder som noget, der kunne have været på en teknologimesse – men du må stadig selv holde øje med toasten."
    },
    {
      "id": "tf33",
      "headline": "Netflix testede at gøre \"Spring intro over\"-knappen eksklusiv for brugere med det dyreste Premium-abonnement.",
      "isTrue": false,
      "fact": "Opdigtet! Heldigvis får alle abonnenter stadig lov til at springe introen over uden at opgradere."
    },
    {
      "id": "tf34",
      "headline": "Københavns Lufthavn testede en særlig ekspreskø i sikkerhedskontrollen for passagerer, der rejser helt uden håndbagage.",
      "isTrue": false,
      "fact": "Opdigtet! Uanset hvor let du pakker, skal du stadig stå i den samme kø som alle os andre – og håbe på, at bakkerne ikke hober sig op."
    },
    {
      "id": "tf35",
      "headline": "Tuborg lancerede en alkoholfri proteinpilsner med 10 gram valleprotein pr. dåse målrettet motionsløbere.",
      "isTrue": false,
      "fact": "Opdigtet! Der er stadig kun den smule naturlige protein fra bygmalt i dåsen – så du må stadig tage din proteinshake ved siden af."
    },
    {
      "id": "tf36",
      "headline": "Apple introducerede en iOS-opdatering, der automatisk arkiverer skærmbilleder af kvitteringer og boardingkort efter 14 dage.",
      "isTrue": false,
      "fact": "Opdigtet! Dine gamle skærmbilleder bliver stadig liggende i Fotos-appen, indtil du selv får taget dig sammen til at rydde op."
    }
  ],
  "closestQuestions": [
    {
      "id": "c01",
      "question": "Hvor mange liter kaffe drikker en gennemsnitlig dansker om året?",
      "answer": 240,
      "unit": "liter",
      "hint": "Inkl. hele befolkningen – fra børn til ældre",
      "fact": "Danskerne drikker ca. 240 liter kaffe om året og ligger helt i top globalt!"
    },
    {
      "id": "c02",
      "question": "Hvor høje er pylonerne på Storebæltsbroens østbro (hængebroen)?",
      "answer": 254,
      "unit": "meter",
      "hint": "Målt over havoverfladen",
      "fact": "Pylonerne er 254 meter høje – højere end både Turning Torso og Marmorkirken!"
    },
    {
      "id": "c03",
      "question": "Hvor lang er Danmarks kystlinje ifølge VisitDenmark?",
      "answer": 7314,
      "unit": "km",
      "hint": "Gæt i hele kilometer",
      "fact": "VisitDenmark opgør kystlinjen til 7.314 km (målinger med alle småbugter når op mod 8.750 km)."
    },
    {
      "id": "c04",
      "question": "Omtrent hvor mange øer og holme (over 100 m²) har Danmark?",
      "answer": 1400,
      "unit": "øer",
      "hint": "Omkring 500 af dem har officielle navne",
      "fact": "Danmark har over 1.400 øer og holme – kun en lille del er beboede!"
    },
    {
      "id": "c05",
      "question": "Hvor langt er det frie spænd mellem pylonerne på Storebæltsbroen?",
      "answer": 1624,
      "unit": "meter",
      "hint": "En af verdens længste hængebroer",
      "fact": "Det frie spænd er 1.624 meter langt!"
    },
    {
      "id": "c06",
      "question": "Hvor stor en procentdel af alle danske hjem har kaffe stående?",
      "answer": 98,
      "unit": "%",
      "hint": "Svar mellem 0 og 100",
      "fact": "Hele 98 % af alle danske hjem har kaffe!"
    },
    {
      "id": "c07",
      "question": "Hvor mange minutter er der på et helt almindeligt år (365 dage)?",
      "answer": 525600,
      "unit": "minutter",
      "hint": "Ikke skudår!",
      "fact": "365 × 24 × 60 = 525.600 minutter!"
    },
    {
      "id": "c08",
      "question": "Hvor høj er statuen af Den Lille Havfrue (uden stenen)?",
      "answer": 125,
      "unit": "cm",
      "hint": "Hun er mindre end de fleste tror!",
      "fact": "Den Lille Havfrue er 125 cm høj og vejer ca. 175 kg."
    },
    {
      "id": "c09",
      "question": "Hvor mange meter lang er sneglegangen op gennem Rundetårn i København?",
      "answer": 209,
      "unit": "meter",
      "hint": "Målt langs midten af rampen",
      "fact": "Sneglegangen er 209 meter lang og snor sig 7,5 gange rundt om tårnets kerne."
    },
    {
      "id": "c10",
      "question": "Hvor højt er Møllehøj – Danmarks højeste naturlige punkt?",
      "answer": 171,
      "unit": "meter",
      "hint": "Ligger i Skanderborg Kommune (afrundet til hele meter)",
      "fact": "Møllehøj er 170,86 meter høj – lige præcis højere end Yding Skovhøj!"
    },
    {
      "id": "c11",
      "question": "Hvor lang er jernbanetunnelen under Storebælt (Østtunnelen)?",
      "answer": 8024,
      "unit": "meter",
      "hint": "Mellem Sjælland og Sprogø",
      "fact": "Østtunnelen er 8.024 meter lang (ca. 8 km)."
    },
    {
      "id": "c12",
      "question": "Hvor mange MILLIONER kopper kaffe drikkes der i Danmark om dagen?",
      "answer": 22,
      "unit": "mio. kopper",
      "hint": "Svar i hele millioner (fx 15 eller 30)",
      "fact": "Danskerne brygger og drikker ca. 20–22 millioner kopper kaffe hver eneste dag!"
    },
    {
      "id": "c13",
      "question": "Hvor lang er hele Storebæltsforbindelsen samlet mellem Fyn og Sjælland?",
      "answer": 18,
      "unit": "km",
      "hint": "Inkl. begge broer og Sprogø",
      "fact": "Hele forbindelsen er ca. 18 km lang."
    },
    {
      "id": "c14",
      "question": "Hvor mange mål scorede Danmark i EM-finalen i herrehåndbold 2026 mod Tyskland?",
      "answer": 34,
      "unit": "mål",
      "hint": "Kampen blev spillet i Boxen i Herning",
      "fact": "Danmark vandt finalen og blev samtidig OL-, VM- og EM-mestre!"
    },
    {
      "id": "c15",
      "question": "Hvor mange lande deltog i det udvidede VM i fodbold 2026 i Nordamerika?",
      "answer": 48,
      "unit": "lande",
      "hint": "Det blev udvidet fra tidligere 32 hold",
      "fact": "VM 2026 var det første med hele 48 deltagende nationer."
    },
    {
      "id": "c16",
      "question": "Hvor mange dage varede NASA’s bemandede måneflyvning Artemis II i 2026?",
      "answer": 10,
      "unit": "dage",
      "hint": "Fra opsendelse til splashdown",
      "fact": "Artemis II fløj rundt om månen og vendte sikkert tilbage efter 10 dage!"
    },
    {
      "id": "c17",
      "question": "Hvor mange liter øl drikker en gennemsnitlig dansker om året?",
      "answer": 67,
      "unit": "liter",
      "hint": "Omtrent på niveau med det europæiske gennemsnit",
      "fact": "Gennemsnitsforbruget i Danmark ligger på ca. 67 liter øl pr. indbygger om året."
    },
    {
      "id": "c18",
      "question": "Hvor mange procent MERE pizza spiser danskerne om fredagen sammenlignet med en gennemsnitsdag?",
      "answer": 23,
      "unit": "%",
      "hint": "Fredag er den store pizzadag i Danmark!",
      "fact": "Vi spiser hele 23 % mere pizza om fredagen end på en gennemsnitsdag!"
    },
    {
      "id": "c19",
      "question": "Omtrent hvor mange beboede øer findes der i Danmark?",
      "answer": 75,
      "unit": "øer",
      "hint": "Ud af alle Danmarks øer og holme",
      "fact": "Af alle Danmarks øer er ca. 72–75 beboede."
    },
    {
      "id": "c20",
      "question": "Hvor højt er rådhustårnet på Københavns Rådhus?",
      "answer": 106,
      "unit": "meter",
      "hint": "Afrundet til hele meter",
      "fact": "Rådhustårnet rager 105,6 meter op over Rådhuspladsen."
    },
    {
      "id": "c21",
      "question": "Hvor mange medlemmer sidder der i Folketinget i alt?",
      "answer": 179,
      "unit": "medlemmer",
      "hint": "Inkl. de nordatlantiske mandater",
      "fact": "Folketinget består af 175 danske, 2 færøske og 2 grønlandske mandater."
    },
    {
      "id": "c22",
      "question": "Hvor mange kommuner er der i Danmark?",
      "answer": 98,
      "unit": "kommuner",
      "hint": "Siden kommunalreformen i 2007",
      "fact": "Der er 98 kommuner fordelt på de 5 regioner."
    },
    {
      "id": "c23",
      "question": "I hvilket årstal åbnede Tivoli i København?",
      "answer": 1843,
      "unit": "årstal",
      "hint": "En af verdens ældste forlystelsesparker",
      "fact": "Georg Carstensen åbnede Tivoli den 15. august 1843."
    },
    {
      "id": "c24",
      "question": "I hvilket årstal blev LEGO grundlagt i Billund?",
      "answer": 1932,
      "unit": "årstal",
      "hint": "Først lavede de trælegetøj!",
      "fact": "Ole Kirk Christiansen grundlagde virksomheden i 1932 – navnet kommer af \"Leg Godt\"."
    },
    {
      "id": "c25",
      "question": "I hvilket årstal blev den allerførste Roskilde Festival afholdt?",
      "answer": 1971,
      "unit": "årstal",
      "hint": "Startede som en todages festival",
      "fact": "Den første Roskilde Festival løb af stablen i august 1971."
    },
    {
      "id": "c26",
      "question": "I hvilket årstal åbnede Storebæltsbroen for biltrafik?",
      "answer": 1998,
      "unit": "årstal",
      "hint": "Toget kom et år før bilerne",
      "fact": "Bilbroen åbnede 14. juni 1998 og gjorde endelig færgeoverfarten overflødig."
    },
    {
      "id": "c27",
      "question": "I hvilket årstal åbnede Øresundsbroen mellem Danmark og Sverige?",
      "answer": 2000,
      "unit": "årstal",
      "hint": "Lige omkring årtusindskiftet",
      "fact": "Forbindelsen åbnede 1. juli 2000."
    },
    {
      "id": "c28",
      "question": "Hvor lang er hele Øresundsforbindelsen samlet mellem København og Malmø?",
      "answer": 16,
      "unit": "km",
      "hint": "Tunnel + kunstig ø (Peberholm) + bro",
      "fact": "Den samlede forbindelse er ca. 16 km lang."
    },
    {
      "id": "c29",
      "question": "Hvor mange meter lang er en international standardfodboldbane?",
      "answer": 105,
      "unit": "meter",
      "hint": "UEFA/FIFA-standard for store stadioner",
      "fact": "Standardmålet er 105 × 68 meter."
    },
    {
      "id": "c30",
      "question": "Hvor mange knogler har et voksent menneske i kroppen?",
      "answer": 206,
      "unit": "knogler",
      "hint": "Babyer fødes med flere, der vokser sammen",
      "fact": "Et voksent skelet består af 206 knogler – over halvdelen sidder i hænder og fødder!"
    },
    {
      "id": "c31",
      "question": "Hvor mange minutter er der i et helt døgn (24 timer)?",
      "answer": 1440,
      "unit": "minutter",
      "hint": "24 × 60",
      "fact": "Et døgn rummer præcis 1.440 minutter."
    },
    {
      "id": "c32",
      "question": "Hvor mange fordybninger (dimples) har en typisk standardgolfbold?",
      "answer": 336,
      "unit": "dimples",
      "hint": "Typisk mellem 300 og 500",
      "fact": "Den klassiske golfbold har 336 fordybninger, der giver bedre løft gennem luften."
    },
    {
      "id": "c33",
      "question": "Hvor højt er verdens højeste bjerg, Mount Everest?",
      "answer": 8848,
      "unit": "meter",
      "hint": "I hele meter over havets overflade",
      "fact": "Den klassiske officielle højde er 8.848 meter (nyere måling siger 8.848,86 m)."
    },
    {
      "id": "c34",
      "question": "Omtrent hvor mange kilometer er der i snit fra Jorden til Månen?",
      "answer": 384400,
      "unit": "km",
      "hint": "Ca. 30 jordkloder i træk",
      "fact": "Gennemsnitsafstanden fra Jorden til Månen er ca. 384.400 km!"
    }
  ],
  "bluffPrompts": [
    "Den sætning, Kongen i sidste sekund blev bedt om at slette fra nytårstalen 2026:",
    "Det mest absurde nytårsforsæt, der allerede bliver brudt den 2. januar kl. 13:14:",
    "Det sidste, du gider have stående i din egen dødsannonce:",
    "Den tyndeste, men mistænkeligt detaljerede undskyldning for at melde afbud til nytårsaften:",
    "Den værste grund til pludselig at blive kaldt ind til HR en fredag kl. 15:55:",
    "Titlen på den uautoriserede Netflix true-crime-dokumentar om det her selskab:",
    "Hvad politiet helst ikke skal finde i din søgehistorik, hvis du pludselig forsvinder:",
    "Den eneste sætning, der øjeblikkeligt dræber stemningen til en familiefødselsdag:",
    "Navnet på den hemmelige gruppechat, hvor alle andre end dig er med:",
    "Din bedste løgn til køen i Netto, når dit kort bliver afvist for tredje gang:",
    "Den mest tvivlsomme grund til, at nogen pludselig skiftede navn og flyttede til Portugal:",
    "Posteringen i din netbank, der får bankrådgiveren til at ringe og spørge, om du har det godt:",
    "Det mest upassende spørgsmål fra én, der vil købe din brugte seng på DBA:",
    "Psykologens korte note på blokken, lige efter du har sagt \"jeg har helt styr på det\":",
    "Det mest skamløse, nogen har prøvet at trække fra i skat:",
    "Den eneste linje på et CV, der øjeblikkeligt garanterer, at man IKKE bliver kaldt til samtale:",
    "Den mest passiv-aggressive kommentar, man kan skrive til en MobilePay-anmodning på 14 kr.:",
    "Første sætning i et LinkedIn-opslag fra én, der lige har smurt en leverpostejmad:",
    "Det mest flabede punkt på regningen, når udlejeren beholder hele dit depositum:",
    "Åbningen på en influencers grådkvalte undskyldning efter en kæmpe shitstorm:",
    "En 1-stjernet anmeldelse af det all-inclusive-hotel, du lige har booket:",
    "Hvad din AI-assistent ville skrive om dig i en hemmelig klagemail til sine udviklere:",
    "Den mest pinlige ting at få hevet ud af håndbagagen i sikkerhedskontrollen:",
    "Den nyeste tilføjelse til sommerhusets husorden, der åbenlyst handler om én bestemt person:",
    "Det mest katastrofale at glemme at lukke, før du deler skærm med hele afdelingen:",
    "Navnet på en helt ny dansk øl brygget specielt til søndag kl. 11:00:",
    "Den eneste ting, du IKKE må sige på første date, selvom det er 100 % sandt:",
    "Titlen på en selvhjælpsbog skrevet af én, der tydeligvis ikke har styr på sit liv:",
    "Den rigtige grund til, at din ven pludselig har råd til en ny bil, men aldrig taler om sit job:",
    "Den mest sandsynlige årsag til, at man bliver bandlyst for livstid fra sit lokale fitnesscenter:",
    "Teksten på valgplakaten fra en politiker, der endelig er helt ærlig:",
    "En dansk konspirationsteori, der lyder ubehageligt troværdig:",
    "Et indslag til en polterabend, der garanteret får brylluppet aflyst:",
    "Den dummeste tatovering at få lavet i fuldskab sammen med én, man lige har mødt:"
  ]
};

module.exports = { DEFAULT_CONTENT };
