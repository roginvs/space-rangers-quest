import * as assert from "assert";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import "mocha";
import { getLang } from "../ui/lang";
import { isServiceWorkerUpdateInProgress, QuestNotFoundView } from "../ui/questInfo";

describe("quest not found", () => {
  it("treats an update as in progress only while a controlling worker is installing or waiting", () => {
    assert.strictEqual(
      isServiceWorkerUpdateInProgress({
        serviceWorkerController: "activated",
        installingServiceWorkerState: "installing",
        waitingServiceWorkerState: null,
      }),
      true,
    );
    assert.strictEqual(
      isServiceWorkerUpdateInProgress({
        serviceWorkerController: "activated",
        installingServiceWorkerState: null,
        waitingServiceWorkerState: "installed",
      }),
      true,
    );
    assert.strictEqual(
      isServiceWorkerUpdateInProgress({
        serviceWorkerController: "activated",
        installingServiceWorkerState: null,
        waitingServiceWorkerState: null,
      }),
      false,
    );
    assert.strictEqual(
      isServiceWorkerUpdateInProgress({
        serviceWorkerController: null,
        installingServiceWorkerState: "installing",
        waitingServiceWorkerState: null,
      }),
      false,
    );
  });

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
    assert.ok(eng.includes("An update is in progress. The quest may appear after the update."));
    assert.ok(eng.includes("Back to quests"));
  });
});
