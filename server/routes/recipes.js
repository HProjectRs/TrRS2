const express = require('express');
const router = express.Router();
const { getDb } = require('../db');

router.get('/', (req, res) => {
  try {
    const db = getDb();
    const { category, status, source } = req.query;

    let query = 'SELECT * FROM recipes WHERE 1=1';
    const params = [];

    if (source === 'pos') { query += ' AND status = ?'; params.push('active'); }
    if (category) { query += ' AND category = ?'; params.push(category); }
    if (status && source !== 'pos') { query += ' AND status = ?'; params.push(status); }

    query += ' ORDER BY name';

    const recipes = db.prepare(query).all(...params);

    for (const recipe of recipes) {
      const ingredients = db.prepare(`
        SELECT ri.*, ii.name as item_name, ii.unit as item_unit, ii.unit_cost,
          sr.name as sub_recipe_name
        FROM recipe_ingredients ri
        LEFT JOIN inventory_items ii ON ri.item_id = ii.id
        LEFT JOIN sub_recipes sr ON ri.sub_recipe_id = sr.id
        WHERE ri.recipe_id = ?
      `).all(recipe.id);
      recipe.ingredients = ingredients;
    }

    res.json({ success: true, data: recipes });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/', (req, res) => {
  try {
    const db = getDb();
    const { name, category, selling_price, status, notes } = req.body;

    const result = db.prepare(`
      INSERT INTO recipes (name, category, selling_price, status, notes)
      VALUES (?, ?, ?, ?, ?)
    `).run(name, category || null, selling_price || 0, status || 'active', notes || null);

    const recipe = db.prepare('SELECT * FROM recipes WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ success: true, data: recipe });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/:id', (req, res) => {
  try {
    const db = getDb();
    const recipe = db.prepare('SELECT * FROM recipes WHERE id = ?').get(req.params.id);

    if (!recipe) {
      return res.status(404).json({ success: false, error: 'Recipe not found' });
    }

    const ingredients = db.prepare(`
      SELECT ri.*, ii.name as item_name, ii.unit as item_unit, ii.unit_cost,
        sr.name as sub_recipe_name
      FROM recipe_ingredients ri
      LEFT JOIN inventory_items ii ON ri.item_id = ii.id
      LEFT JOIN sub_recipes sr ON ri.sub_recipe_id = sr.id
      WHERE ri.recipe_id = ?
    `).all(recipe.id);

    recipe.ingredients = ingredients;
    res.json({ success: true, data: recipe });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.put('/:id', (req, res) => {
  try {
    const db = getDb();
    const recipe = db.prepare('SELECT * FROM recipes WHERE id = ?').get(req.params.id);
    if (!recipe) {
      return res.status(404).json({ success: false, error: 'Recipe not found' });
    }

    const { name, category, selling_price, status, notes } = req.body;

    db.prepare(`
      UPDATE recipes SET name = ?, category = ?, selling_price = ?, status = ?, notes = ?
      WHERE id = ?
    `).run(
      name || recipe.name,
      category !== undefined ? category : recipe.category,
      selling_price !== undefined ? selling_price : recipe.selling_price,
      status || recipe.status,
      notes !== undefined ? notes : recipe.notes,
      req.params.id
    );

    const updated = db.prepare('SELECT * FROM recipes WHERE id = ?').get(req.params.id);
    res.json({ success: true, data: updated });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.delete('/:id', (req, res) => {
  try {
    const db = getDb();
    const recipe = db.prepare('SELECT * FROM recipes WHERE id = ?').get(req.params.id);
    if (!recipe) {
      return res.status(404).json({ success: false, error: 'Recipe not found' });
    }

    const orderItems = db.prepare('SELECT COUNT(*) as count FROM order_items WHERE recipe_id = ?').get(req.params.id);
    const menuItems = db.prepare('SELECT COUNT(*) as count FROM menu_items WHERE recipe_id = ?').get(req.params.id);

    if (orderItems.count > 0 || menuItems.count > 0) {
      db.prepare("UPDATE recipes SET status = 'inactive' WHERE id = ?").run(req.params.id);
      return res.json({ success: true, data: { message: 'Recipe deactivated (has references)' } });
    }

    db.prepare('DELETE FROM recipes WHERE id = ?').run(req.params.id);
    res.json({ success: true, data: { message: 'Recipe deleted' } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/:id/ingredients', (req, res) => {
  try {
    const db = getDb();
    const recipe = db.prepare('SELECT * FROM recipes WHERE id = ?').get(req.params.id);
    if (!recipe) {
      return res.status(404).json({ success: false, error: 'Recipe not found' });
    }

    const { item_id, quantity, unit, waste_percent, sub_recipe_id } = req.body;

    const result = db.prepare(`
      INSERT INTO recipe_ingredients (recipe_id, item_id, quantity, unit, waste_percent, sub_recipe_id)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(req.params.id, item_id || null, quantity || 0, unit || null, waste_percent || 0, sub_recipe_id || null);

    const ingredient = db.prepare(`
      SELECT ri.*, ii.name as item_name, ii.unit_cost,
        sr.name as sub_recipe_name
      FROM recipe_ingredients ri
      LEFT JOIN inventory_items ii ON ri.item_id = ii.id
      LEFT JOIN sub_recipes sr ON ri.sub_recipe_id = sr.id
      WHERE ri.id = ?
    `).get(result.lastInsertRowid);

    res.status(201).json({ success: true, data: ingredient });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.put('/ingredients/:id', (req, res) => {
  try {
    const db = getDb();
    const ingredient = db.prepare('SELECT * FROM recipe_ingredients WHERE id = ?').get(req.params.id);
    if (!ingredient) {
      return res.status(404).json({ success: false, error: 'Ingredient not found' });
    }

    const { item_id, quantity, unit, waste_percent, sub_recipe_id } = req.body;

    db.prepare(`
      UPDATE recipe_ingredients SET item_id = ?, quantity = ?, unit = ?, waste_percent = ?, sub_recipe_id = ?
      WHERE id = ?
    `).run(
      item_id !== undefined ? item_id : ingredient.item_id,
      quantity !== undefined ? quantity : ingredient.quantity,
      unit !== undefined ? unit : ingredient.unit,
      waste_percent !== undefined ? waste_percent : ingredient.waste_percent,
      sub_recipe_id !== undefined ? sub_recipe_id : ingredient.sub_recipe_id,
      req.params.id
    );

    const updated = db.prepare(`
      SELECT ri.*, ii.name as item_name, ii.unit_cost,
        sr.name as sub_recipe_name
      FROM recipe_ingredients ri
      LEFT JOIN inventory_items ii ON ri.item_id = ii.id
      LEFT JOIN sub_recipes sr ON ri.sub_recipe_id = sr.id
      WHERE ri.id = ?
    `).get(req.params.id);

    res.json({ success: true, data: updated });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.delete('/ingredients/:id', (req, res) => {
  try {
    const db = getDb();
    const ingredient = db.prepare('SELECT * FROM recipe_ingredients WHERE id = ?').get(req.params.id);
    if (!ingredient) {
      return res.status(404).json({ success: false, error: 'Ingredient not found' });
    }

    db.prepare('DELETE FROM recipe_ingredients WHERE id = ?').run(req.params.id);
    res.json({ success: true, data: { message: 'Ingredient removed' } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/:id/calculate-cost', (req, res) => {
  try {
    const db = getDb();
    const recipe = db.prepare('SELECT * FROM recipes WHERE id = ?').get(req.params.id);
    if (!recipe) {
      return res.status(404).json({ success: false, error: 'Recipe not found' });
    }

    const ingredients = db.prepare(`
      SELECT ri.*, ii.unit_cost, ii.current_stock
      FROM recipe_ingredients ri
      LEFT JOIN inventory_items ii ON ri.item_id = ii.id
      WHERE ri.recipe_id = ?
    `).all(recipe.id);

    let totalCost = 0;

    for (const ing of ingredients) {
      if (ing.sub_recipe_id) {
        const subRecipe = db.prepare(`
          SELECT sri.*, ii.unit_cost
          FROM sub_recipe_ingredients sri
          LEFT JOIN inventory_items ii ON sri.item_id = ii.id
          WHERE sri.sub_recipe_id = ?
        `).all(ing.sub_recipe_id);

        const subRecipeTotal = subRecipe.reduce((sum, si) => sum + (si.unit_cost || 0) * (si.quantity || 0), 0);
        const purchaseQtySub = (ing.quantity || 1) / (1 - (ing.waste_percent || 0) / 100);
        totalCost += subRecipeTotal * purchaseQtySub;
      } else {
        const purchaseQty = (ing.quantity || 0) / (1 - (ing.waste_percent || 0) / 100);
        const itemCost = (ing.unit_cost || 0) * purchaseQty;
        totalCost += itemCost;
      }
    }

    const foodCostPct = recipe.selling_price > 0 ? (totalCost / recipe.selling_price) * 100 : 0;

    db.prepare('UPDATE recipes SET cost_price = ?, food_cost_pct = ? WHERE id = ?').run(totalCost, foodCostPct, req.params.id);

    const updated = db.prepare('SELECT * FROM recipes WHERE id = ?').get(req.params.id);
    res.json({ success: true, data: updated });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/recalculate-all', (req, res) => {
  try {
    const db = getDb();
    const recipes = db.prepare('SELECT * FROM recipes').all();
    for (const recipe of recipes) {
      const ingredients = db.prepare(`
        SELECT ri.*, ii.unit_cost, ii.current_stock
        FROM recipe_ingredients ri
        LEFT JOIN inventory_items ii ON ri.item_id = ii.id
        WHERE ri.recipe_id = ?
      `).all(recipe.id);
      let totalCost = 0;
      for (const ing of ingredients) {
        if (ing.sub_recipe_id) {
          const subRecipe = db.prepare(`
            SELECT sri.*, ii.unit_cost
            FROM sub_recipe_ingredients sri
            LEFT JOIN inventory_items ii ON sri.item_id = ii.id
            WHERE sri.sub_recipe_id = ?
          `).all(ing.sub_recipe_id);
          const subRecipeTotal = subRecipe.reduce((sum, si) => sum + (si.unit_cost || 0) * (si.quantity || 0), 0);
          const purchaseQtySub = (ing.quantity || 1) / (1 - (ing.waste_percent || 0) / 100);
          totalCost += subRecipeTotal * purchaseQtySub;
        } else {
          const purchaseQty = (ing.quantity || 0) / (1 - (ing.waste_percent || 0) / 100);
          totalCost += (ing.unit_cost || 0) * purchaseQty;
        }
      }
      const foodCostPct = recipe.selling_price > 0 ? (totalCost / recipe.selling_price) * 100 : 0;
      db.prepare('UPDATE recipes SET cost_price = ?, food_cost_pct = ? WHERE id = ?').run(totalCost, foodCostPct, recipe.id);
    }
    res.json({ success: true, data: { message: 'All recipes recalculated', count: recipes.length } });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

router.get('/:id/food-cost', (req, res) => {
  try {
    const db = getDb();
    const recipe = db.prepare('SELECT * FROM recipes WHERE id = ?').get(req.params.id);
    if (!recipe) {
      return res.status(404).json({ success: false, error: 'Recipe not found' });
    }

    const ingredients = db.prepare(`
      SELECT ri.*, ii.unit_cost, ii.name as item_name
      FROM recipe_ingredients ri
      LEFT JOIN inventory_items ii ON ri.item_id = ii.id
      WHERE ri.recipe_id = ?
    `).all(recipe.id);

    let totalCost = 0;
    const breakdown = [];

    for (const ing of ingredients) {
      let cost = 0;
      if (ing.sub_recipe_id) {
        const subIngredients = db.prepare(`
          SELECT sri.*, ii.unit_cost, ii.name as item_name
          FROM sub_recipe_ingredients sri
          LEFT JOIN inventory_items ii ON sri.item_id = ii.id
          WHERE sri.sub_recipe_id = ?
        `).all(ing.sub_recipe_id);

        for (const si of subIngredients) {
          cost += (si.unit_cost || 0) * (si.quantity || 0);
        }
        cost *= (ing.quantity || 1);
      } else {
        cost = (ing.unit_cost || 0) * (ing.quantity || 0) * (1 + (ing.waste_percent || 0) / 100);
      }

      totalCost += cost;
      breakdown.push({
        item_name: ing.item_name,
        quantity: ing.quantity,
        cost: cost,
        waste_percent: ing.waste_percent
      });
    }

    const foodCostPct = recipe.selling_price > 0 ? (totalCost / recipe.selling_price) * 100 : 0;

    res.json({
      success: true,
      data: {
        recipe_id: recipe.id,
        recipe_name: recipe.name,
        selling_price: recipe.selling_price,
        cost_price: totalCost,
        food_cost_pct: foodCostPct,
        breakdown,
        target_food_cost: 30,
        status: foodCostPct <= 30 ? 'good' : foodCostPct <= 40 ? 'acceptable' : 'high'
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/sub-recipes', (req, res) => {
  try {
    const db = getDb();
    const subRecipes = db.prepare(`
      SELECT sr.*,
        (SELECT json_group_array(json_object('id', sri.id, 'item_id', sri.item_id, 'item_name', COALESCE(ii.name, ''), 'quantity', sri.quantity, 'unit', sri.unit))
         FROM sub_recipe_ingredients sri LEFT JOIN inventory_items ii ON sri.item_id = ii.id WHERE sri.sub_recipe_id = sr.id) as ingredients
      FROM sub_recipes sr
      ORDER BY sr.name
    `).all();

    res.json({ success: true, data: subRecipes });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/sub-recipes', (req, res) => {
  try {
    const db = getDb();
    const { name, yield_qty, unit } = req.body;

    const result = db.prepare(`
      INSERT INTO sub_recipes (name, yield_qty, unit)
      VALUES (?, ?, ?)
    `).run(name, yield_qty || 1, unit || null);

    const subRecipe = db.prepare('SELECT * FROM sub_recipes WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ success: true, data: subRecipe });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/sub-recipes/:id/ingredients', (req, res) => {
  try {
    const db = getDb();
    const subRecipe = db.prepare('SELECT * FROM sub_recipes WHERE id = ?').get(req.params.id);
    if (!subRecipe) {
      return res.status(404).json({ success: false, error: 'Sub-recipe not found' });
    }

    const { item_id, quantity, unit } = req.body;

    const result = db.prepare(`
      INSERT INTO sub_recipe_ingredients (sub_recipe_id, item_id, quantity, unit)
      VALUES (?, ?, ?, ?)
    `).run(req.params.id, item_id, quantity || 0, unit || null);

    const ingredient = db.prepare(`
      SELECT sri.*, ii.name as item_name FROM sub_recipe_ingredients sri
      LEFT JOIN inventory_items ii ON sri.item_id = ii.id WHERE sri.id = ?
    `).get(result.lastInsertRowid);

    res.status(201).json({ success: true, data: ingredient });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
