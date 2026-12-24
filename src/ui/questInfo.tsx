import * as React from "react";
import { DivFadeinCss } from "./common";
import { LangTexts } from "./lang";
import { WonProofs, GameWonProofs } from "./db/defs";
import { Player, Lang } from "../lib/qmplayer/player";
import {
  GameState,
  initGame,
  performJump,
  Quest,
  getUIState,
  getGameLog,
  GameLog,
} from "../lib/qmplayer/funcs";
import { JUMP_I_AGREE } from "../lib/qmplayer/defs";
import { Index, Game } from "../packGameData/defs";
import { AppNavbar } from "./appNavbar";
import { ButtonDropdown, DropdownMenu, DropdownToggle, DropdownItem } from "reactstrap";
import { QuestReplaceTags } from "./questReplaceTags";
import { substitute } from "../lib/substitution";
import { DEFAULT_DAYS_TO_PASS_QUEST } from "../lib/qmplayer/defs";
import { SRDateToString } from "../lib/qmplayer/funcs";
import classnames from "classnames";

import { observer } from "mobx-react";
import { IReactionDisposer, reaction } from "mobx";
import { Store } from "./store";
import { getGameTaskText } from "../lib/getGameTaskText";
import {
  getQuestStartLine,
  questStartLineIsEmpty,
  QuestStartLineParts,
} from "../lib/questStartLine";
import { toggleFullscreen } from "./questPlay/fullscreen";
import { SKIP_WAITING_MESSAGE_DATA } from "./consts";

export function isServiceWorkerUpdateInProgress(state: {
  serviceWorkerController: ServiceWorkerState | null;
  installingServiceWorkerState: ServiceWorkerState | null;
  waitingServiceWorkerState: ServiceWorkerState | null;
}): boolean {
  return !!(
    state.serviceWorkerController &&
    (state.installingServiceWorkerState || state.waitingServiceWorkerState)
  );
}

export function QuestNotFoundView({
  l,
  openedUrl,
  updateInProgress,
}: {
  l: LangTexts;
  openedUrl: string;
  updateInProgress: boolean;
}) {
  return (
    <DivFadeinCss className="container">
      <div className="text-center">
        <div className="quest-not-found-url text-muted mb-3">{openedUrl}</div>
        <h4>{l.questNotFound}</h4>
        {updateInProgress ? (
          <div className="quest-not-found-update">
            <i className="fa fa-spin fa-circle-o-notch" /> {l.questNotFoundUpdate}
          </div>
        ) : null}
        <div className="row justify-content-center quest-not-found-actions">
          <div className="col-md-4">
            <button
              className={classnames("btn btn-block btn-ligth mb-2")}
              onClick={() => {
                location.hash = `/quests`;
              }}
            >
              <i className="fa fa-reply" /> {l.backToList}
            </button>
          </div>
        </div>
      </div>
    </DivFadeinCss>
  );
}

@observer
export class QuestNotFound extends React.Component<{
  store: Store;
}> {
  private mounted = false;
  private reloadStarted = false;
  private reloadTimer: number | undefined;
  private disposeUpdateReaction: IReactionDisposer | undefined;

  componentDidMount() {
    this.mounted = true;
    window.scrollTo(0, 0);
    this.checkForAppUpdate();
    this.disposeUpdateReaction = reaction(
      () => ({
        controller: this.props.store.serviceWorkerController,
        waiting: this.props.store.waitingServiceWorker,
        waitingState: this.props.store.waitingServiceWorkerState,
      }),
      () => this.reloadIfUpdateReady(),
      { fireImmediately: true },
    );
  }
  componentWillUnmount() {
    this.mounted = false;
    if (this.disposeUpdateReaction) {
      this.disposeUpdateReaction();
    }
    if (this.reloadTimer !== undefined) {
      window.clearTimeout(this.reloadTimer);
    }
  }
  private checkForAppUpdate() {
    if (!("serviceWorker" in navigator)) {
      return;
    }
    navigator.serviceWorker
      .getRegistration()
      .then((reg) => {
        if (reg) {
          return reg.update();
        }
        return undefined;
      })
      .catch((e) => console.warn(e));
  }
  private reloadIfUpdateReady() {
    const store = this.props.store;
    if (!this.mounted || this.reloadStarted || store.reloadingPage) {
      return;
    }
    if (!store.serviceWorkerController || !store.waitingServiceWorker) {
      return;
    }
    this.reloadStarted = true;
    store.waitingServiceWorker.postMessage(SKIP_WAITING_MESSAGE_DATA);
    this.reloadTimer = window.setTimeout(() => {
      if (!this.mounted || this.props.store.reloadingPage) {
        return;
      }
      this.props.store.reloadingPage = true;
      window.location.reload();
    }, 1000);
  }
  render() {
    const store = this.props.store;
    return (
      <QuestNotFoundView
        l={store.l}
        openedUrl={location.href}
        updateInProgress={isServiceWorkerUpdateInProgress(store)}
      />
    );
  }
}

function QuestStartLineView({ parts }: { parts: QuestStartLineParts }) {
  const chunks: React.ReactNode[] = [];
  if (parts.from && parts.to) {
    chunks.push(
      <span className="quest-start-route" key="route">
        {parts.from}
        <svg className="quest-start-mark" viewBox="0 0 16 6" aria-hidden="true">
          <path d="M0 2.15H9V.35L16 3 9 5.65V3.85H0z" />
        </svg>
        {parts.to}
      </span>,
    );
  } else if (parts.from || parts.to) {
    chunks.push(<span key="route">{parts.from || parts.to}</span>);
  }
  if (parts.who) {
    chunks.push(<span key="who">{parts.who}</span>);
  }
  if (parts.reputation) {
    chunks.push(<span key="reputation">{parts.reputation}</span>);
  }
  return (
    <>
      {chunks.map((chunk, index) => (
        <React.Fragment key={index}>
          {index > 0 ? " · " : null}
          {chunk}
        </React.Fragment>
      ))}
    </>
  );
}

interface QuestInfoState {
  lastSavedGameState?: GameState | null;
  error?: string | Error;
}

@observer
export class QuestInfo extends React.Component<
  {
    store: Store;
    gameName: string;
  },
  QuestInfoState
> {
  state: QuestInfoState = {};
  componentDidMount() {
    this.props.store.db
      .getLocalSaving(this.props.gameName)
      .then((x) => x || null)
      .catch((e) => null)
      .then((lastSavedGameState) =>
        this.setState({
          lastSavedGameState,
        }),
      )
      .catch((e) => console.warn(e));
    window.scrollTo(0, 0);
  }
  render() {
    const { l, player, index, db } = this.props.store;

    const gameName = this.props.gameName;
    const game = index.quests.find((x) => x.gameName === gameName);
    if (!game) {
      return <QuestNotFound store={this.props.store} />;
    }
    const passedQuest = this.props.store.wonProofs
      ? this.props.store.wonProofs.get(gameName)
      : null;

    return (
      <DivFadeinCss className="container">
        <div className="text-center mb-3">
          <h4>{game.gameName}</h4>
          <div>
            <small>
              {game.lang === "eng"
                ? `Hardness: ${game.hardness} · ${game.questOrigin}`
                : `Сложность: ${game.hardness} · ${game.questOrigin}`}
            </small>
          </div>
          {(() => {
            if (
              typeof game.givingRace !== "number" ||
              typeof game.planetRace !== "number" ||
              typeof game.playerCareer !== "number" ||
              typeof game.playerRace !== "number" ||
              typeof game.reputationChange !== "number"
            ) {
              return null;
            }
            const parts = getQuestStartLine({
              givingRace: game.givingRace,
              planetRace: game.planetRace,
              playerCareer: game.playerCareer,
              playerRace: game.playerRace,
              reputationChange: game.reputationChange,
              lang: game.lang,
            });
            if (questStartLineIsEmpty(parts)) {
              return null;
            }
            return (
              <div>
                <small className="quest-start-line">
                  <QuestStartLineView parts={parts} />
                </small>
              </div>
            );
          })()}
          <div>
            <small>
              {(() => {
                // copy-paste from questList
                if (passedQuest === undefined) {
                  return <i className="text-muted fa fa-spin fa-circle-o-notch" />;
                }

                if (
                  passedQuest === null ||
                  // tslint:disable-next-line:strict-type-predicates
                  typeof passedQuest !== "object" ||
                  Object.keys(passedQuest).length < 1
                ) {
                  return;
                }
                return Object.keys(passedQuest)
                  .map((k) => {
                    const log = passedQuest[k];
                    const firstStep = log.performedJumps.slice(0).shift();
                    const lastStep = log.performedJumps.slice(-1).shift();
                    if (!firstStep || !lastStep) {
                      return null;
                    }
                    const durationsMins = Math.ceil(
                      (new Date(lastStep.dateUnix).getTime() -
                        new Date(firstStep.dateUnix).getTime()) /
                        (1000 * 60),
                    );
                    return {
                      started: firstStep.dateUnix,
                      end: lastStep.dateUnix,
                      durationsMins,
                      k,
                    };
                  })
                  .filter((x) => x)
                  .sort((a, b) => {
                    if (a === null || b === null) {
                      return 0;
                    } else {
                      return a.started - b.started;
                    }
                  })
                  .map((x) =>
                    x ? (
                      <div key={x.k}>
                        {l.passed} {new Date(x.end).toLocaleString()} ({x.durationsMins}{" "}
                        {l.minutesShort})
                        {/*
                                                        {new Date(x.started).toLocaleString()} - {
                                                            new Date(x.end).toLocaleString()}
                                                        */}
                      </div>
                    ) : null,
                  );
              })()}
            </small>
          </div>
        </div>
        <div className="mb-3 bootstrap-style">
          <QuestReplaceTags str={getGameTaskText(game.taskText, player)} />
        </div>
        <div className="row">
          <div className="col-md-4">
            <button
              className={classnames("btn btn-block mb-2", {
                "btn-primary": !this.state.lastSavedGameState,
              })}
              onClick={() => {
                this.props.store.db
                  .saveGame(this.props.gameName, null)
                  .then(() => {
                    location.hash = `/quests/${gameName}/play`;
                  })
                  .catch((e) => console.error(e));
                toggleFullscreen(true);
              }}
            >
              <i className="fa fa-rocket" /> {l.startFromTheStart}
            </button>
          </div>
          <div className="col-md-4">
            <button
              className={classnames("btn btn-block mb-2", {
                "btn-primary": !!this.state.lastSavedGameState,
                disabled: !this.state.lastSavedGameState,
              })}
              onClick={() => {
                location.hash = `/quests/${gameName}/play`;
                toggleFullscreen(true);
              }}
            >
              {this.state.lastSavedGameState === undefined ? (
                <i className="fa fa-spin fa-spinner" />
              ) : this.state.lastSavedGameState ? (
                <>
                  <i className="fa fa-save" /> {l.startFromLastSave}
                </>
              ) : (
                <>
                  {" "}
                  <i className="fa fa-circle-o" /> {l.noLastSave}
                </>
              )}
            </button>
          </div>

          <div className="col-md-4">
            <button
              className={classnames("btn btn-block btn-ligth mb-2")}
              onClick={async () => {
                location.hash = `/quests`;
              }}
            >
              <i className="fa fa-reply" /> {l.backToList}
            </button>
          </div>
        </div>
      </DivFadeinCss>
    );
  }
}
