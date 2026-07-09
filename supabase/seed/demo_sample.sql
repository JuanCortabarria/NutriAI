-- DEMO / sample data for local testing only (NOT the production catalog).
-- A small Argentine recipe bank + the ingredients it needs, in ES and EN.
-- Idempotent: safe to run multiple times. Apply with the DB superuser (bypasses
-- RLS), e.g.:  docker exec -i supabase_db_NutriAI psql -U postgres -d postgres < this.sql

-- ---------------------------------------------------------------------------
-- Ingredient catalog
-- ---------------------------------------------------------------------------
insert into ingredient_catalog
  (slug, name_es, name_en, aisle, default_unit, allergens, diet_flags,
   kcal_per_100, protein_per_100, carbs_per_100, fat_per_100, price_tier, is_pantry_staple)
values
  ('huevo','Huevo','Egg','almacen','unit','{egg}','{egg}',155,13,1.1,11,1,false),
  ('pan-integral','Pan integral','Whole-wheat bread','panaderia','g','{gluten}','{}',247,13,41,3.4,1,false),
  ('avena','Avena','Oats','almacen','g','{gluten}','{}',389,17,66,7,1,false),
  ('leche','Leche','Milk','lacteos','ml','{lactose}','{dairy}',42,3.4,5,1,1,false),
  ('banana','Banana','Banana','verduleria','unit','{}','{}',89,1.1,23,0.3,1,false),
  ('pechuga-pollo','Pechuga de pollo','Chicken breast','carniceria','g','{}','{meat}',165,31,0,3.6,2,false),
  ('carne-picada','Carne picada','Ground beef','carniceria','g','{}','{meat}',250,26,0,15,2,false),
  ('arroz','Arroz','Rice','almacen','g','{}','{}',130,2.7,28,0.3,1,false),
  ('fideos','Fideos','Pasta','almacen','g','{gluten}','{}',158,6,31,0.9,1,false),
  ('lenteja','Lentejas','Lentils','almacen','g','{}','{}',116,9,20,0.4,1,false),
  ('cebolla','Cebolla','Onion','verduleria','unit','{}','{}',40,1.1,9,0.1,1,false),
  ('papa','Papa','Potato','verduleria','unit','{}','{}',77,2,17,0.1,1,false),
  ('zanahoria','Zanahoria','Carrot','verduleria','unit','{}','{}',41,0.9,10,0.2,1,false),
  ('palta','Palta','Avocado','verduleria','unit','{}','{}',160,2,9,15,2,false),
  ('tomate-triturado','Tomate triturado','Crushed tomato','almacen','g','{}','{}',32,1.6,7,0.3,1,false),
  ('aceite','Aceite','Oil','almacen','ml','{}','{}',884,0,0,100,1,true),
  ('sal','Sal','Salt','almacen','g','{}','{}',0,0,0,0,1,true)
on conflict (slug) do nothing;

-- ---------------------------------------------------------------------------
-- Recipes (fixed UUIDs so ingredients can reference them). ES = a…, EN = b…
-- ---------------------------------------------------------------------------
insert into recipes
  (id, language, title, slot, steps, prep_minutes, servings_base,
   kcal_per_serving, protein_g, carbs_g, fat_g, allergens, diet_tags, price_tier, source, status)
values
  -- Breakfasts
  ('a0000000-0000-4000-8000-000000000001','es','Avena con banana','breakfast',
   '["Calenta la leche en una olla.","Agrega la avena y coci 3-4 minutos revolviendo.","Servi con banana en rodajas."]',
   10,2,330,13,55,7,'{gluten,lactose}','{vegetarian}',1,'curated','approved'),
  ('b0000000-0000-4000-8000-000000000001','en','Oatmeal with banana','breakfast',
   '["Heat the milk in a pot.","Add the oats and cook 3-4 minutes, stirring.","Serve topped with sliced banana."]',
   10,2,330,13,55,7,'{gluten,lactose}','{vegetarian}',1,'curated','approved'),
  ('a0000000-0000-4000-8000-000000000002','es','Tostadas con palta y huevo','breakfast',
   '["Tosta el pan.","Pisa la palta y untala sobre las tostadas.","Coci los huevos a gusto y ponelos arriba.","Salpimenta."]',
   12,2,380,18,30,22,'{gluten,egg}','{vegetarian}',2,'curated','approved'),
  ('b0000000-0000-4000-8000-000000000002','en','Avocado and egg toast','breakfast',
   '["Toast the bread.","Mash the avocado and spread it on the toast.","Cook the eggs to taste and place on top.","Season with salt and pepper."]',
   12,2,380,18,30,22,'{gluten,egg}','{vegetarian}',2,'curated','approved'),
  -- Lunches
  ('a0000000-0000-4000-8000-000000000003','es','Pollo con arroz y zanahoria','lunch',
   '["Hervi el arroz.","Corta el pollo en cubos y saltea con aceite.","Suma la zanahoria en rodajas y coci hasta tiernizar.","Servi con el arroz."]',
   30,2,520,42,55,12,'{}','{}',2,'curated','approved'),
  ('b0000000-0000-4000-8000-000000000003','en','Chicken with rice and carrots','lunch',
   '["Boil the rice.","Cube the chicken and saute with oil.","Add sliced carrots and cook until tender.","Serve with the rice."]',
   30,2,520,42,55,12,'{}','{}',2,'curated','approved'),
  ('a0000000-0000-4000-8000-000000000004','es','Fideos con salsa de tomate','lunch',
   '["Hervi los fideos.","Rehoga la cebolla con aceite.","Agrega el tomate triturado y coci 10 minutos.","Mezcla con los fideos."]',
   25,2,480,14,88,8,'{gluten}','{vegan,vegetarian}',1,'curated','approved'),
  ('b0000000-0000-4000-8000-000000000004','en','Pasta with tomato sauce','lunch',
   '["Boil the pasta.","Saute the onion in oil.","Add the crushed tomato and cook 10 minutes.","Toss with the pasta."]',
   25,2,480,14,88,8,'{gluten}','{vegan,vegetarian}',1,'curated','approved'),
  -- Dinners
  ('a0000000-0000-4000-8000-000000000005','es','Guiso de lentejas','dinner',
   '["Rehoga cebolla y zanahoria.","Suma las lentejas y la papa en cubos.","Cubri con agua y coci 30 minutos.","Salpimenta y servi."]',
   40,2,420,20,65,8,'{}','{vegan,vegetarian}',1,'curated','approved'),
  ('b0000000-0000-4000-8000-000000000005','en','Lentil stew','dinner',
   '["Saute the onion and carrot.","Add the lentils and cubed potato.","Cover with water and cook 30 minutes.","Season and serve."]',
   40,2,420,20,65,8,'{}','{vegan,vegetarian}',1,'curated','approved'),
  ('a0000000-0000-4000-8000-000000000006','es','Carne picada con pure de papa','dinner',
   '["Hervi las papas y hace un pure con la leche.","Rehoga la cebolla y suma la carne picada.","Coci hasta dorar.","Servi la carne sobre el pure."]',
   35,2,560,34,45,26,'{lactose}','{}',2,'curated','approved'),
  ('b0000000-0000-4000-8000-000000000006','en','Ground beef with mashed potato','dinner',
   '["Boil the potatoes and mash them with the milk.","Saute the onion and add the ground beef.","Cook until browned.","Serve the beef over the mash."]',
   35,2,560,34,45,26,'{lactose}','{}',2,'curated','approved')
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Recipe ingredients (qty for servings_base = 2). Both language variants of a
-- dish share the same ingredient rows/quantities.
-- ---------------------------------------------------------------------------
insert into recipe_ingredients (recipe_id, ingredient_id, qty, unit)
select r.id, c.id, x.qty, c.default_unit
from (values
  -- Avena con banana
  ('a0000000-0000-4000-8000-000000000001','avena',100),
  ('a0000000-0000-4000-8000-000000000001','leche',400),
  ('a0000000-0000-4000-8000-000000000001','banana',2),
  ('b0000000-0000-4000-8000-000000000001','avena',100),
  ('b0000000-0000-4000-8000-000000000001','leche',400),
  ('b0000000-0000-4000-8000-000000000001','banana',2),
  -- Tostadas con palta y huevo
  ('a0000000-0000-4000-8000-000000000002','pan-integral',120),
  ('a0000000-0000-4000-8000-000000000002','palta',1),
  ('a0000000-0000-4000-8000-000000000002','huevo',2),
  ('a0000000-0000-4000-8000-000000000002','sal',2),
  ('b0000000-0000-4000-8000-000000000002','pan-integral',120),
  ('b0000000-0000-4000-8000-000000000002','palta',1),
  ('b0000000-0000-4000-8000-000000000002','huevo',2),
  ('b0000000-0000-4000-8000-000000000002','sal',2),
  -- Pollo con arroz y zanahoria
  ('a0000000-0000-4000-8000-000000000003','pechuga-pollo',300),
  ('a0000000-0000-4000-8000-000000000003','arroz',150),
  ('a0000000-0000-4000-8000-000000000003','zanahoria',2),
  ('a0000000-0000-4000-8000-000000000003','aceite',15),
  ('a0000000-0000-4000-8000-000000000003','sal',3),
  ('b0000000-0000-4000-8000-000000000003','pechuga-pollo',300),
  ('b0000000-0000-4000-8000-000000000003','arroz',150),
  ('b0000000-0000-4000-8000-000000000003','zanahoria',2),
  ('b0000000-0000-4000-8000-000000000003','aceite',15),
  ('b0000000-0000-4000-8000-000000000003','sal',3),
  -- Fideos con salsa de tomate
  ('a0000000-0000-4000-8000-000000000004','fideos',200),
  ('a0000000-0000-4000-8000-000000000004','tomate-triturado',400),
  ('a0000000-0000-4000-8000-000000000004','cebolla',1),
  ('a0000000-0000-4000-8000-000000000004','aceite',15),
  ('a0000000-0000-4000-8000-000000000004','sal',3),
  ('b0000000-0000-4000-8000-000000000004','fideos',200),
  ('b0000000-0000-4000-8000-000000000004','tomate-triturado',400),
  ('b0000000-0000-4000-8000-000000000004','cebolla',1),
  ('b0000000-0000-4000-8000-000000000004','aceite',15),
  ('b0000000-0000-4000-8000-000000000004','sal',3),
  -- Guiso de lentejas
  ('a0000000-0000-4000-8000-000000000005','lenteja',200),
  ('a0000000-0000-4000-8000-000000000005','papa',2),
  ('a0000000-0000-4000-8000-000000000005','zanahoria',1),
  ('a0000000-0000-4000-8000-000000000005','cebolla',1),
  ('a0000000-0000-4000-8000-000000000005','aceite',15),
  ('a0000000-0000-4000-8000-000000000005','sal',3),
  ('b0000000-0000-4000-8000-000000000005','lenteja',200),
  ('b0000000-0000-4000-8000-000000000005','papa',2),
  ('b0000000-0000-4000-8000-000000000005','zanahoria',1),
  ('b0000000-0000-4000-8000-000000000005','cebolla',1),
  ('b0000000-0000-4000-8000-000000000005','aceite',15),
  ('b0000000-0000-4000-8000-000000000005','sal',3),
  -- Carne picada con pure
  ('a0000000-0000-4000-8000-000000000006','carne-picada',300),
  ('a0000000-0000-4000-8000-000000000006','papa',4),
  ('a0000000-0000-4000-8000-000000000006','leche',100),
  ('a0000000-0000-4000-8000-000000000006','cebolla',1),
  ('a0000000-0000-4000-8000-000000000006','aceite',15),
  ('a0000000-0000-4000-8000-000000000006','sal',3),
  ('b0000000-0000-4000-8000-000000000006','carne-picada',300),
  ('b0000000-0000-4000-8000-000000000006','papa',4),
  ('b0000000-0000-4000-8000-000000000006','leche',100),
  ('b0000000-0000-4000-8000-000000000006','cebolla',1),
  ('b0000000-0000-4000-8000-000000000006','aceite',15),
  ('b0000000-0000-4000-8000-000000000006','sal',3)
) as x(recipe_id, slug, qty)
join recipes r on r.id = x.recipe_id::uuid
join ingredient_catalog c on c.slug = x.slug
on conflict (recipe_id, ingredient_id) do nothing;
