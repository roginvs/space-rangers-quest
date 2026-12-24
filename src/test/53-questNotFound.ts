import * as assert from "assert";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import "mocha";
import { getLang } from "../ui/lang";
import { QuestNotFoundView } from "../ui/questInfo";

describe("quest not found", () => {
  it("renders the quest name, heading and back button without the update line", () => {
    const html = renderToStaticMarkup(
      React.createElement(QuestNotFoundView, {
        l: getLang("rus"),
        questName: "NewQuest",
        updateInProgress: false,
      }),
    );
    assert.ok(html.includes("<h4>NewQuest</h4>"));
    assert.ok(html.includes("Квест не найден"));
    assert.ok(!html.includes("<h4>Квест не найден</h4>"));
    assert.ok(html.includes('class="mb-3 bootstrap-style text-center"'));
    assert.ok(html.includes("К списку квестов"));
    assert.ok(!html.includes("https://"));
    assert.ok(!html.includes("Происходит обновление"));
  });

  it("renders the update line in Russian and English while an update is in progress", () => {
    const rus = renderToStaticMarkup(
      React.createElement(QuestNotFoundView, {
        l: getLang("rus"),
        questName: "NewQuest",
        updateInProgress: true,
      }),
    );
    assert.ok(rus.includes("<h4>NewQuest</h4>"));
    assert.ok(rus.includes("fa-circle-o-notch"));
    assert.ok(rus.includes("Происходит обновление. Возможно, квест появится после обновления."));

    const eng = renderToStaticMarkup(
      React.createElement(QuestNotFoundView, {
        l: getLang("eng"),
        questName: "NewQuest",
        updateInProgress: true,
      }),
    );
    assert.ok(eng.includes("<h4>NewQuest</h4>"));
    assert.ok(eng.includes("Quest not found"));
    assert.ok(!eng.includes("<h4>Quest not found</h4>"));
    assert.ok(eng.includes('class="mb-3 bootstrap-style text-center"'));
    assert.ok(eng.includes("An update is in progress. The quest may appear after the update."));
    assert.ok(eng.includes("Back to quests"));
  });
});
