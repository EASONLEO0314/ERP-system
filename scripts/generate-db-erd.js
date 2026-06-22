const fs = require("node:fs");
const path = require("node:path");

const rootDir = path.resolve(__dirname, "..");
const schemaPath = path.join(rootDir, "prisma", "schema.prisma");
const outputDir = path.join(rootDir, "database-erd");

function parseList(value) {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function parseRelation(attributeText) {
  const fieldsMatch = attributeText.match(/fields:\s*\[([^\]]+)\]/);
  const referencesMatch = attributeText.match(/references:\s*\[([^\]]+)\]/);
  if (!fieldsMatch || !referencesMatch) {
    return null;
  }

  const onDeleteMatch = attributeText.match(/onDelete:\s*([A-Za-z]+)/);
  return {
    fields: parseList(fieldsMatch[1]),
    references: parseList(referencesMatch[1]),
    onDelete: onDeleteMatch ? onDeleteMatch[1] : null,
  };
}

function parsePrismaSchema(source) {
  const modelRegex = /model\s+(\w+)\s*\{([\s\S]*?)\n\}/g;
  const models = [];
  const edges = [];
  let match;

  while ((match = modelRegex.exec(source))) {
    const [, name, body] = match;
    const fields = [];

    for (const rawLine of body.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith("//") || line.startsWith("@@")) {
        continue;
      }

      const fieldMatch = line.match(/^(\w+)\s+([^\s]+)(?:\s+(.*))?$/);
      if (!fieldMatch) {
        continue;
      }

      const [, fieldName, rawType, attributeText = ""] = fieldMatch;
      const relation = parseRelation(attributeText);
      const field = {
        name: fieldName,
        type: rawType,
        attributes: attributeText.trim(),
        isId: /(^|\s)@id(\s|$)/.test(attributeText),
        isUnique: /(^|\s)@unique(\s|$)/.test(attributeText),
        isRelation: Boolean(relation),
      };
      fields.push(field);

      if (relation) {
        edges.push({
          from: name,
          to: rawType.replace(/\?|\[\]/g, ""),
          field: fieldName,
          fields: relation.fields,
          references: relation.references,
          onDelete: relation.onDelete,
        });
      }
    }

    models.push({ name, fields });
  }

  return { models, edges };
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getColumn(modelName) {
  if (/^(Department|JobLevel|UserCategory|UserCategoryBusinessRule|Permission)/.test(modelName)) return 0;
  if (/^(User|Customer|Project|PhaseTemplate|Milestone)/.test(modelName)) return 1;
  if (/^(WorkStatus|DailyReport|MonthlySummary|Weekly|Ai|AuditLog|Feishu)/.test(modelName)) return 2;
  if (/^(Leave|Annual|Sick|Salary|Employee)/.test(modelName)) return 3;
  return 1;
}

function layoutModels(models) {
  const columns = new Map();
  for (const model of models) {
    const col = getColumn(model.name);
    if (!columns.has(col)) columns.set(col, []);
    columns.get(col).push(model);
  }

  const cardWidth = 270;
  const xGap = 120;
  const yGap = 34;
  const headerHeight = 28;
  const rowHeight = 18;
  const margin = 48;
  const positions = new Map();
  let maxHeight = 0;

  for (const col of [...columns.keys()].sort((a, b) => a - b)) {
    const columnModels = columns.get(col).sort((a, b) => a.name.localeCompare(b.name));
    let y = margin;
    for (const model of columnModels) {
      const height = headerHeight + model.fields.length * rowHeight + 14;
      positions.set(model.name, {
        x: margin + col * (cardWidth + xGap),
        y,
        width: cardWidth,
        height,
      });
      y += height + yGap;
    }
    maxHeight = Math.max(maxHeight, y);
  }

  return {
    positions,
    width: margin * 2 + 4 * cardWidth + 3 * xGap,
    height: maxHeight + margin,
    cardWidth,
    headerHeight,
    rowHeight,
  };
}

function edgePath(fromBox, toBox) {
  const fromRight = fromBox.x + fromBox.width;
  const toLeft = toBox.x;
  const fromLeft = fromBox.x;
  const toRight = toBox.x + toBox.width;
  const fromY = fromBox.y + Math.min(fromBox.height - 18, Math.max(36, fromBox.height * 0.5));
  const toY = toBox.y + Math.min(toBox.height - 18, Math.max(36, toBox.height * 0.5));

  if (fromRight <= toLeft) {
    const midX = fromRight + (toLeft - fromRight) / 2;
    return `M ${fromRight} ${fromY} L ${midX} ${fromY} L ${midX} ${toY} L ${toLeft} ${toY}`;
  }

  if (toRight <= fromLeft) {
    const midX = toRight + (fromLeft - toRight) / 2;
    return `M ${fromLeft} ${fromY} L ${midX} ${fromY} L ${midX} ${toY} L ${toRight} ${toY}`;
  }

  const loopX = Math.max(fromRight, toRight) + 42;
  return `M ${fromRight} ${fromY} L ${loopX} ${fromY} L ${loopX} ${toY} L ${toRight} ${toY}`;
}

function renderSvg(parsed) {
  const layout = layoutModels(parsed.models);
  const { positions, headerHeight, rowHeight } = layout;
  const generatedAt = new Date().toISOString().slice(0, 10);

  const edgeSvg = parsed.edges
    .filter((edge) => positions.has(edge.from) && positions.has(edge.to))
    .map((edge) => {
      const fromBox = positions.get(edge.from);
      const toBox = positions.get(edge.to);
      const pathData = edgePath(fromBox, toBox);
      const labelX = (fromBox.x + fromBox.width + toBox.x) / 2;
      const labelY = (fromBox.y + fromBox.height / 2 + toBox.y + toBox.height / 2) / 2 - 4;
      const label = `${edge.fields.join(",")} -> ${edge.references.join(",")}`;
      return `
        <path class="edge" d="${pathData}" marker-end="url(#arrow)" />
        <text class="edge-label" x="${labelX}" y="${labelY}">${escapeHtml(label)}</text>`;
    })
    .join("\n");

  const nodeSvg = parsed.models
    .map((model) => {
      const box = positions.get(model.name);
      const rows = model.fields
        .map((field, index) => {
          const y = box.y + headerHeight + 22 + index * rowHeight;
          const badge = field.isId ? "PK" : field.isUnique ? "UQ" : field.isRelation ? "FK" : "";
          const type = field.type.replace(/\[\]/g, "[]");
          return `
            <text class="badge" x="${box.x + 10}" y="${y}">${badge}</text>
            <text class="field-name" x="${box.x + 42}" y="${y}">${escapeHtml(field.name)}</text>
            <text class="field-type" x="${box.x + box.width - 10}" y="${y}" text-anchor="end">${escapeHtml(type)}</text>`;
        })
        .join("\n");

      return `
        <g class="table">
          <rect class="card" x="${box.x}" y="${box.y}" width="${box.width}" height="${box.height}" rx="4" />
          <rect class="header" x="${box.x}" y="${box.y}" width="${box.width}" height="${headerHeight}" rx="4" />
          <text class="table-title" x="${box.x + 12}" y="${box.y + 19}">${escapeHtml(model.name)}</text>
          ${rows}
        </g>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${layout.width}" height="${layout.height}" viewBox="0 0 ${layout.width} ${layout.height}">
  <defs>
    <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
      <path d="M 0 0 L 10 5 L 0 10 z" fill="#7b8794" />
    </marker>
    <style>
      .background { fill: #2f3030; }
      .card { fill: #343536; stroke: #4a4d50; stroke-width: 1; }
      .header { fill: #202123; stroke: #4a4d50; stroke-width: 1; }
      .table-title { fill: #f4f6f8; font: 600 12px Arial, sans-serif; }
      .field-name { fill: #d9dee3; font: 10px Consolas, monospace; }
      .field-type { fill: #b0bac5; font: 10px Consolas, monospace; }
      .badge { fill: #8ea4b8; font: 700 8px Arial, sans-serif; }
      .edge { fill: none; stroke: #59616a; stroke-width: 1; opacity: 0.78; }
      .edge-label { fill: #c3c9d0; font: 8px Consolas, monospace; paint-order: stroke; stroke: #2f3030; stroke-width: 3px; stroke-linejoin: round; }
      .meta { fill: #aeb6bf; font: 12px Arial, sans-serif; }
    </style>
  </defs>
  <rect class="background" width="100%" height="100%" />
  <text class="meta" x="48" y="28">ERP database relationship diagram - generated from prisma/schema.prisma on ${generatedAt}</text>
  ${edgeSvg}
  ${nodeSvg}
</svg>
`;
}

function renderMermaid(parsed) {
  const lines = ["erDiagram"];
  for (const edge of parsed.edges) {
    lines.push(`  ${edge.to} ||--o{ ${edge.from} : "${edge.fields.join(", ")}"`);
  }
  for (const model of parsed.models) {
    lines.push(`  ${model.name} {`);
    for (const field of model.fields) {
      const key = field.isId ? " PK" : field.isUnique ? " UK" : "";
      lines.push(`    ${field.type.replace(/\?|\[\]/g, "")} ${field.name}${key}`);
    }
    lines.push("  }");
  }
  return `${lines.join("\n")}\n`;
}

function writeOutputs() {
  const schema = fs.readFileSync(schemaPath, "utf8");
  const parsed = parsePrismaSchema(schema);
  fs.mkdirSync(outputDir, { recursive: true });
  fs.writeFileSync(path.join(outputDir, "schema-relationship-diagram.svg"), renderSvg(parsed), "utf8");
  fs.writeFileSync(path.join(outputDir, "schema-relationship-diagram.mmd"), renderMermaid(parsed), "utf8");
  fs.writeFileSync(path.join(outputDir, "schema-relationship-data.json"), JSON.stringify(parsed, null, 2), "utf8");
  return parsed;
}

if (require.main === module) {
  const parsed = writeOutputs();
  console.log(`Generated ERD for ${parsed.models.length} models and ${parsed.edges.length} relations.`);
  console.log(path.join(outputDir, "schema-relationship-diagram.svg"));
}

module.exports = {
  parsePrismaSchema,
  renderMermaid,
  renderSvg,
  writeOutputs,
};
