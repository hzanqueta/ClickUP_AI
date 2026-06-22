// src/api-clickup.js
'use strict';

var { BASE_URL } = require('./constants');
function apiErrorMessage(err, service = "API") {
  const msg = err.message || "";
  if (msg.includes("503")) return `${service} unavailable (503) \u2014 try again in a few seconds.`;
  if (msg.includes("502") || msg.includes("504")) return `${service} gateway error \u2014 try again shortly.`;
  if (msg.includes("429")) return `${service} rate limit reached \u2014 wait a moment and retry.`;
  if (msg.includes("401") || msg.includes("403")) return `${service} authentication error \u2014 check your API key in Settings.`;
  if (msg.includes("Failed to fetch") || msg.includes("NetworkError")) return `Network error \u2014 check your connection.`;
  return `${service} error: ${msg}`;
}
var ClickUpAPI = class {
  constructor(apiKey) {
    this.apiKey = apiKey;
  }
  async request(method, path, body = null) {
    const res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers: { "Authorization": this.apiKey, "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : void 0
    });
    if (!res.ok) {
      const e = await res.text();
      throw new Error(`ClickUp API ${res.status}: ${e}`);
    }
    return res.json();
  }
  async getWorkspaces() {
    return (await this.request("GET", "/team")).teams;
  }
  async getSpaces(wsId) {
    return (await this.request("GET", `/team/${wsId}/space?archived=false`)).spaces;
  }
  async getFolders(spaceId) {
    return (await this.request("GET", `/space/${spaceId}/folder?archived=false`)).folders;
  }
  async getListsFromSpace(spaceId) {
    return (await this.request("GET", `/space/${spaceId}/list?archived=false`)).lists;
  }
  async getListsFromFolder(folderId) {
    return (await this.request("GET", `/folder/${folderId}/list?archived=false`)).lists;
  }
  async getList(listId) {
    return this.request("GET", `/list/${listId}`);
  }
  async getTasksFromList(listId) {
    return (await this.request("GET", `/list/${listId}/task?archived=false`)).tasks;
  }
  async createTask(listId, data) {
    return this.request("POST", `/list/${listId}/task`, data);
  }
  async createList(spaceId, folderId, name) {
    if (folderId) return this.request("POST", `/folder/${folderId}/list`, { name });
    return this.request("POST", `/space/${spaceId}/list`, { name });
  }
  async createFolder(spaceId, name) {
    return this.request("POST", `/space/${spaceId}/folder`, { name });
  }
  async addComment(taskId, text) {
    return this.request("POST", `/task/${taskId}/comment`, { comment_text: text });
  }
};
module.exports = { ClickUpAPI, apiErrorMessage };
