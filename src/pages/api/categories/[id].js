import sql from '../../../lib/db.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function PATCH({ params, request }) {
  try {
    const { id } = params || {};

    if (!id || typeof id !== 'string' || !UUID_REGEX.test(id.trim())) {
      return new Response(
        JSON.stringify({ success: false, error: 'Invalid or missing category ID' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return new Response(
        JSON.stringify({ success: false, error: 'Invalid JSON payload' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const { name, icon } = body || {};

    if (!name || typeof name !== 'string' || name.trim() === '') {
      return new Response(
        JSON.stringify({ success: false, error: 'Category name is required' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const trimmedName = name.trim();
    if (trimmedName.length > 50) {
      return new Response(
        JSON.stringify({ success: false, error: 'Category name must be 50 characters or fewer' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const categoryId = id.trim();
    const trimmedIcon =
      typeof icon === 'string' && icon.trim().length > 0 ? icon.trim().slice(0, 30) : null;

    const existingCategory = await sql`
      SELECT id, type FROM categories WHERE id = ${categoryId} LIMIT 1
    `;

    if (existingCategory.length === 0) {
      return new Response(
        JSON.stringify({ success: false, error: 'Category not found' }),
        { status: 404, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const duplicate = await sql`
      SELECT id FROM categories
      WHERE LOWER(name) = LOWER(${trimmedName})
        AND type = ${existingCategory[0].type}::transaction_type
        AND id <> ${categoryId}
      LIMIT 1
    `;

    if (duplicate.length > 0) {
      return new Response(
        JSON.stringify({
          success: false,
          error: `A ${existingCategory[0].type.toLowerCase()} category named "${trimmedName}" already exists.`,
        }),
        { status: 409, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const result = await sql`
      UPDATE categories
      SET
        name = ${trimmedName},
        icon = COALESCE(${trimmedIcon}, icon)
      WHERE id = ${categoryId}
      RETURNING *
    `;

    if (result.length === 0) {
      return new Response(
        JSON.stringify({ success: false, error: 'Category not found' }),
        { status: 404, headers: { 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ success: true, category: result[0] }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    if (err?.code === '23505') {
      return new Response(
        JSON.stringify({
          success: false,
          error: 'A category with this name and type already exists.',
        }),
        { status: 409, headers: { 'Content-Type': 'application/json' } }
      );
    }

    console.error('Error updating category:', err);
    return new Response(
      JSON.stringify({ success: false, error: err.message || 'Internal server error' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}

export async function DELETE({ params }) {
  try {
    const { id } = params || {};

    if (!id || typeof id !== 'string' || !UUID_REGEX.test(id.trim())) {
      return new Response(
        JSON.stringify({ success: false, error: 'Invalid or missing category ID' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const categoryId = id.trim();

    const [{ count }] = await sql`
      SELECT COUNT(*)::int AS count
      FROM transactions
      WHERE category_id = ${categoryId}
    `;

    if (count > 0) {
      return new Response(
        JSON.stringify({
          success: false,
          error: 'Cannot delete a category that has existing transactions. Reassign or delete those transactions first.',
        }),
        { status: 409, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const result = await sql`
      DELETE FROM categories
      WHERE id = ${categoryId}
      RETURNING *
    `;

    if (result.length === 0) {
      return new Response(
        JSON.stringify({ success: false, error: 'Category not found' }),
        { status: 404, headers: { 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ success: true, message: 'Category deleted' }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    console.error('Error deleting category:', err);
    return new Response(
      JSON.stringify({ success: false, error: err.message || 'Internal server error' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
