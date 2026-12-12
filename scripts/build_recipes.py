import json
raw=json.load(open("data/raw.json"))
P,D,M,X="Produce","Dairy & eggs","Meat & fish","Pantry"
R=[
 dict(slug="cucumber-salad",hero="ice.karimcooks",title="Creamy Tuna Cucumber Salad",meal="Lunch",mins=10,serves=2,kcal=621,protein=82,
  tags=["High protein","No cook"],
  ing=[("2 cans","Tuna",M),("2 large","Cucumbers",P),("1 cup","Corn",X),("1/2","Red onion, julienned",P),("2-3 tbsp","Fresh dill",P),("1 cup","Non-fat Greek yogurt",D),("3 tbsp","Light mayo",X),("2 tbsp","Yellow mustard",X),("2 cloves","Garlic, minced",P),("1","Lemon, juiced",P),("2 tsp","Honey",X)],
  steps=["Thinly slice the cucumbers and julienne the red onion.","Whisk Greek yogurt, mayo, mustard, garlic, lemon juice, honey and salt into a creamy dressing. Add a splash of water if too thick.","Drain the tuna and add it to a big bowl with cucumber, corn, onion and dill.","Pour over the dressing, toss, and adjust salt and lemon to taste."]),
 dict(slug="marry-me-chicken",hero="foodie_mette",title="Marry Me Chicken",meal="Dinner",mins=35,serves=3,
  tags=["One pan","Creamy"],
  ing=[("400 g","Chicken tenderloins",M),("2 tsp","Oregano",X),("2 tsp","Paprika",X),("2 cloves","Garlic",P),("1","Shallot",P),("60 ml","Dry white wine",X),("100 ml","Chicken stock",X),("350 ml","Heavy cream",D),("1 tbsp","Tomato paste",X),("50 g","Parmesan, grated",D),("1/2 jar","Sun-dried tomatoes",X),("3-4 handfuls","Fresh spinach",P),("1 bunch","Fresh basil",P)],
  steps=["Season chicken with oregano, paprika, garlic, salt and pepper. Marinate 15-30 min.","Sear the chicken 3 min per side until golden, then set aside.","In the same pan, soften the shallot 2-3 min, add garlic for 30 sec, then deglaze with white wine for 1 min.","Stir in stock, cream, tomato paste, spices, Parmesan and sun-dried tomatoes. Simmer 4-5 min.","Wilt in the spinach, return the chicken and cook 5 min more.","Finish with fresh basil and extra Parmesan."]),
 dict(slug="shakshuka",hero="ruhamasfood",title="Saba Kaduri's Shakshuka",meal="Breakfast",mins=20,serves=3,
  tags=["Vegetarian","One pan"],
  ing=[("1/4 cup","Extra virgin olive oil",X),("1 tsp","Paprika",X),("1/2 tsp","Ground cumin",X),("1 tsp","Caraway seeds",X),("3","Roma tomatoes",P),("1","Long green pepper",P),("3 cloves","Garlic",P),("4 tbsp","Tomato paste",X),("1 tsp","Brown sugar",X),("1 tsp","Sweet chili sauce",X),("6","Eggs",D),("2 tbsp","Cilantro",P)],
  steps=["Warm the olive oil with salt, paprika, caraway and cumin to bloom the spices.","Layer sliced tomatoes, then peppers and garlic. Don't stir; simmer about 2 min until soft.","Mix in tomato paste, sugar and sweet chili sauce.","Add 3/4 cup water, stir and cook 5 min.","Crack the eggs over the sauce, top with cilantro and flaky salt.","Cover and cook on low about 10 min until the eggs are set how you like."]),
 dict(slug="baked-feta-pasta",hero="feelgoodfoodie",title="High-Protein Salmon Feta Pasta",meal="Dinner",mins=30,serves=4,
  tags=["High protein","Sheet pan"],
  ing=[("4 fillets","Salmon, skin removed",M),("1 block (8 oz)","Feta cheese",D),("1 cup","Cherry tomatoes",P),("3 tbsp","Olive oil",X),("2 tsp","Oregano",X),("1/2 tsp","Garlic powder",X),("5 oz","Baby spinach",P),("8 oz","Penne pasta",X)],
  steps=["Preheat oven to 400°F / 200°C.","Add feta, cherry tomatoes and salmon to a baking dish. Drizzle with olive oil and season.","Bake 20-25 min until the salmon flakes and the tomatoes burst.","Stir in spinach and let it wilt 2-3 min.","Flake the salmon and mash feta and tomatoes into a creamy sauce.","Toss in the cooked penne, loosening with pasta water if needed."]),
 dict(slug="overnight-oats",hero="mariannas_pantry",title="Chocolate PB Overnight Oats",meal="Breakfast",mins=5,serves=1,
  tags=["Meal prep","High protein"],
  ing=[("1/2 cup","Rolled oats",X),("2 tsp","Chia seeds",X),("1 tbsp","Powdered peanut butter",X),("1 pinch","Cinnamon",X),("1/4 cup","Yogurt",D),("1/2","Banana, mashed",P),("1 cup","Chocolate protein almond milk",D),("1/4 cup","Dark chocolate (optional shell)",X)],
  steps=["Add oats, chia, powdered peanut butter and cinnamon to a jar.","Stir in yogurt, mashed banana and chocolate almond milk.","Optional: top with melted dark chocolate + coconut oil for a crackable shell.","Refrigerate overnight. Make a few jars for the week."]),
 dict(slug="smash-burger-tacos",hero="ayline.ea",title="Smash Burger Tacos",meal="Dinner",mins=25,serves=4,
  tags=["Crowd pleaser","Weeknight"],
  ing=[("700 g","Ground beef",M),("8-10","Mini tortillas",X),("10 slices","Cheddar cheese",D),("1 cup","Lettuce, chopped",P),("1","Onion, caramelized",P),("3 tbsp","Mayo",X),("2 tbsp","Ketchup",X),("1 tbsp","Dijon mustard",X),("2 tbsp","Pickle juice",X),("1 tbsp","Paprika",X)],
  steps=["Roll beef into small balls and smash them thin onto each tortilla.","Season with salt and black pepper.","Cook tortilla-side up, meat-side down in a hot oiled pan; top with cheddar.","Mix mayo, ketchup, mustard, pickle juice and spices for the sauce.","Fill with sauce, lettuce and caramelized onion, fold and serve."]),
 dict(slug="dubai-chocolate",hero="turkuazkitchen",title="Dubai Chocolate Cheesecake",meal="Dessert",mins=90,serves=12,
  tags=["Viral","Weekend project"],
  ing=[("3.5 cups","Kataifi pastry",X),("5 tbsp","Butter",D),("1/2 cup","Raw pistachios",X),("3 x 8 oz","Cream cheese",D),("1/3 cup","Sour cream",D),("3/4 cup","Heavy cream",D),("1 1/3 cups","Sugar",X),("3","Eggs",D),("1 cup","Pistachio cream",X),("125 g","Dark chocolate (66%)",X)],
  steps=["Toast 2 cups kataifi in butter with sugar, pistachios and salt; press into a springform pan.","Beat cream cheese, sour cream, heavy cream, sugar, flour, corn starch and vanilla; add eggs one at a time.","Pour over the crust and bake low and slow in a water bath; cool completely.","Toast the remaining kataifi and fold it into the pistachio cream; spread over the cheesecake.","Finish with melted dark chocolate and crushed pistachios. Chill before slicing."]),
 dict(slug="birria-tacos",hero="_nada_dl",title="Birria Tacos",meal="Dinner",mins=180,serves=4,
  tags=["Slow cook","Weekend"],
  ing=[("600 g","Beef chuck",M),("2","Dried red chilies",X),("4 cloves","Garlic",P),("1","Onion",P),("1","Tomato",P),("1 tsp","Tomato paste",X),("1/2 tsp","Cumin",X),("1 stick","Cinnamon",X),("1 tsp","Paprika",X),("2 cups","Beef broth",X),("8","Tortillas",X),("1 cup","Mozzarella",D),("1 bunch","Cilantro",P),("1","Lemon",P)],
  steps=["Blend rehydrated chilies with garlic, onion, tomato, tomato paste and spices.","Brown the beef, cover with the sauce and broth, and simmer low until it shreds (about 2.5 h).","Shred the beef; keep the broth as consommé.","Dip tortillas in the fat on top of the consommé, fill with beef and mozzarella, and crisp in a pan.","Serve with onion, cilantro, lemon and a cup of consommé for dipping."]),
 dict(slug="cottage-cheese-flatbread",hero="tasteofhome",title="Cottage Cheese Flatbread",meal="Lunch",mins=45,serves=2,
  tags=["3 ingredients","Low carb"],
  ing=[("1 cup","Cottage cheese",D),("2","Eggs",D),("1/2 tsp","Salt",X),("1/4 tsp","Garlic powder",X),("1/4 tsp","Onion powder",X)],
  steps=["Blend cottage cheese, eggs and seasonings until completely smooth.","Spread thin on a lined baking tray.","Bake at 325-350°F for about 40 min until golden and firm.","Cool, then use as a wrap or sandwich bread."]),
 dict(slug="salmon-rice-bowl",hero="joebaena",title="Baked Salmon Rice Bowl",meal="Lunch",mins=25,serves=2,
  tags=["Meal prep","Fresh"],
  ing=[("2 fillets","Salmon",M),("1 cup","Rice",X),("2 cups","Chicken broth",X),("1/4 head","Red & green cabbage",P),("1","Carrot",P),("1","Cucumber",P),("1","Avocado",P),("1","Lime",P),("2 tbsp","Mayo",X),("1 tbsp","Sriracha",X)],
  steps=["Cook washed rice in chicken broth.","Dice the salmon, season with smoked paprika, chili and garlic powder, and bake until just cooked.","Toss shredded cabbage, carrot and cucumber with lime and salt.","Build bowls with rice, salmon, slaw and avocado; finish with sriracha mayo and chives."]),
]
SKIP={"instagram","googlesearch","pepsi_th","quakerbrasil","insiderfood"}
out=[]
for r in R:
    s=raw[r["slug"]]; hero=next(h for h in s["heroes"] if h["handle"]==r["hero"])
    seen={hero["handle"]}; also=[]
    for v in s["videos"]+s["heroes"]:
        if v["handle"] in seen or v["handle"] in SKIP or not v.get("thumb"): continue
        seen.add(v["handle"]); also.append({k:v.get(k) for k in ("platform","handle","name","avatar","thumb","publishedAt","views","likes","url")})
    a=s["aggregations"]
    rec={**{k:v for k,v in r.items() if k not in("hero","ing")},
      "ingredients":[{"qty":q,"item":i,"aisle":c} for q,i,c in r["ing"]],
      "source":{k:hero.get(k) for k in ("platform","handle","name","avatar","thumb","publishedAt","views","likes","comments","followers","verified","url","duration")},
      "proof":{"query":s["query"],"videos":s["totalCount"],"totalViews":a["totalViewsCount"],"avgViews":a["averageViewsCount"],"avgEngagement":a.get("averageEngagementRatePerViews")},
      "alsoMadeBy":also[:6]}
    out.append(rec)
json.dump({"fetchedAt":"2026-12-12","recipes":out},open("app/src/recipes.json","w"),indent=1)
for o in out: print(o["slug"],o["proof"]["videos"],len(o["alsoMadeBy"]),o["source"]["views"])
