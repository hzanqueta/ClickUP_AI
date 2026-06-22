// src/helpers.js
'use strict';

var IMAGE_EXTENSIONS = ["png", "jpg", "jpeg", "webp"];
function parseExcalidraw(jsonStr) {
  try {
    const data = JSON.parse(jsonStr);
    return (data.elements || []).filter((el) => el.type === "text" && el.text?.trim()).map((el) => el.text.trim()).join("\n");
  } catch (e) {
    return "";
  }
}
function parseCanvas(jsonStr) {
  try {
    const data = JSON.parse(jsonStr);
    const childOf = {};
    (data.edges || []).forEach((e) => {
      childOf[e.toNode] = e.fromNode;
    });
    const nodeMap = {};
    (data.nodes || []).forEach((n) => {
      if (n.type === "text" && n.text) nodeMap[n.id] = n.text.trim();
    });
    const roots = (data.nodes || []).filter((n) => n.type === "text" && n.text && !childOf[n.id]);
    const lines = [];
    const renderNode = (id, depth) => {
      if (!nodeMap[id]) return;
      lines.push(`${"  ".repeat(depth)}- ${nodeMap[id]}`);
      Object.entries(childOf).filter(([, parent]) => parent === id).forEach(([child]) => renderNode(child, depth + 1));
    };
    roots.forEach((n) => renderNode(n.id, 0));
    return lines.join("\n");
  } catch (e) {
    return "";
  }
}
async function fileToBase64(app, file) {
  const buffer = await app.vault.readBinary(file);
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}
function mimeTypeFromExtension(ext) {
  return { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp" }[ext] || "image/png";
}
function parseTasksSection(content) {
  if (!content) return [];
  const heading = /^## Tasks[ \t]*$/m.exec(content);
  if (!heading) return [];
  const afterHeading = content.slice(heading.index + heading[0].length).replace(/^\r?\n/, "");
  const nextSectionIndex = afterHeading.search(/^#{1,2}\s+.+$/m);
  const section = nextSectionIndex >= 0 ? afterHeading.slice(0, nextSectionIndex) : afterHeading;
  const roots = [];
  let currentParent = null;
  for (const line of section.split(/\r?\n/)) {
    const m = line.match(/^(\s*)- \[ \] (.+)$/);
    if (!m) continue;
    let taskText = m[2];
    const due = taskText.match(/<!--\s*due:\s*([^>]+?)\s*-->/)?.[1]?.trim() || null;
    const comment = taskText.match(/<!--\s*comment:\s*([^>]+?)\s*-->/)?.[1]?.trim() || null;
    const priorityStr = taskText.match(/<!--\s*priority:\s*([^>]+?)\s*-->/)?.[1]?.trim() || null;
    const priority = priorityStr ? parseInt(priorityStr, 10) : 0;
    taskText = taskText.replace(/<!--\s*(?:due|comment|priority):[^>]+-->/g, "").trim();
    if (!taskText) continue;
    const task = { name: taskText, due, comment, priority, subtasks: [] };
    if (m[1].length === 0) {
      roots.push(task);
      currentParent = task;
    } else if (currentParent) {
      currentParent.subtasks.push(task);
    }
  }
  return roots;
}
function parseDueDate(dateStr) {
  if (!dateStr) return null;
  const ts = new Date(dateStr).getTime();
  return isNaN(ts) ? null : ts;
}
function noteHasTasks(content) {
  return parseTasksSection(content).length > 0;
}
module.exports = {
  IMAGE_EXTENSIONS,
  parseExcalidraw,
  parseCanvas,
  fileToBase64,
  mimeTypeFromExtension,
  parseTasksSection,
  parseDueDate,
  noteHasTasks
};
