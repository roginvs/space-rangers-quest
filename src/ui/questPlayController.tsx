import * as React from "react";
import {
  GameState,
  initGame,
  performJump,
  Quest,
  getUIState,
  getGameLog,
} from "../lib/qmplayer/funcs";
import { JUMP_I_AGREE } from "../lib/qmplayer/defs";
import { Game } from "../packGameData/defs";

import { DATA_DIR } from "./consts";
import { loadQuestFromUrl } from "../lib/parseQuestGz";

import { observer } from "mobx-react";
import { Store } from "./store";

import { QuestPlay } from "./questPlay/questPlay";
import { attachQuestHash, restoreSavedGame } from "../lib/qmplayer/replay";
import { toJS } from "mobx";
import { ErrorInfo } from "./common";
import { Progress } from "reactstrap";

interface QuestPlayState {
  quest?: Quest;
  game?: Game;
  gameState?: GameState | null;
  questLoadProgress: number;
  noMusic?: boolean;

  error?: Error;

  thinkingSavingGame?: boolean;
  thinkingSavingWin?: boolean;
}

@observer
export class QuestPlayController extends React.Component<
  {
    store: Store;
    gameName: string;
  },
  QuestPlayState
> {
  state: QuestPlayState = {
    questLoadProgress: 0,
  };

  componentDidMount() {
    this.loadData().catch((e) => this.setState({ error: e }));
  }

  async loadData() {
    const game = this.props.store.index.quests.find((x) => x.gameName === this.props.gameName);
    if (!game) {
      location.hash = "#";
      return;
    }
    this.setState({
      game,
    });
    const noMusic = (await this.props.store.db.getConfigLocal("noMusic")) || undefined;
    this.setState({
      noMusic,
    });

    const quest = (await loadQuestFromUrl(DATA_DIR + game.filename, (progress) => {
      this.setState({
        questLoadProgress: progress,
      });
    })) as Quest;

    const saved = await this.props.store.db.getLocalSaving(this.props.gameName);
    const gameState = saved ? restoreSavedGame(quest, saved) : saved;

    this.setState({
      quest,
      gameState,
    });
  }

  saveGame(gameState: null | GameState) {
    this.setState({
      thinkingSavingGame: true,
    });
    const quest = this.state.quest;
    const toSave = gameState && quest ? attachQuestHash(quest, gameState) : gameState;
    this.props.store.db
      .saveGame(this.props.gameName, toSave)
      .catch((e) => console.warn(e))
      .then(() =>
        this.setState({
          thinkingSavingGame: false,
        }),
      )
      .catch((e) => console.error(e));
  }
  render() {
    const { l, player } = this.props.store;
    const quest = this.state.quest;
    const gameState = this.state.gameState;
    const game = this.state.game;
    if (this.state.error) {
      return (
        <ErrorInfo error={this.state.error}>
          <a href="#">{l.back}</a>
        </ErrorInfo>
      );
    }

    if (!quest || !game || gameState === undefined) {
      const percents = Math.round(this.state.questLoadProgress * 100);
      return (
        <div className="my-3 container">
          <div className="text-center">
            {l.loadingQuest} {percents}%
          </div>
          <Progress value={percents} />
        </div>
      );
    }

    return (
      <QuestPlay
        quest={quest}
        gameState={gameState}
        player={toJS(player)}
        setGameState={(newState) => {
          this.saveGame(newState);

          if (getUIState(quest, newState, player).gameState === "win") {
            this.setState({
              thinkingSavingWin: true,
            });
            this.props.store.db
              .setGamePassing(this.props.gameName, getGameLog(newState))
              .then(() => this.props.store.loadWinProofsFromLocal())
              .catch((e) => console.warn(e))
              .then(() =>
                this.setState({
                  thinkingSavingWin: false,
                }),
              )
              .catch((e) => console.warn(e));
          }

          this.setState({
            gameState: newState,
          });
        }}
        defaultMusicList={this.props.store.defaultMusicList}
        isMusic={!this.state.noMusic}
        setIsMusic={(newIsMusic) => {
          this.setState(
            {
              noMusic: !newIsMusic,
            },
            () => {
              this.props.store.db
                .setConfigBoth("noMusic", !!this.state.noMusic)
                .catch((e) => console.warn(e));
            },
          );
        }}
        onExit={() => {
          location.hash = `/quests/${this.props.gameName}`;
        }}
        busySaving={!!this.state.thinkingSavingWin}
        showTaskInfoOnQuestStart={false}
      />
    );
  }
}

function removeSerialEmptyStrings(input: string[]) {
  const output: typeof input = [];
  for (let i = 0; i < input.length; i++) {
    if (input[i]) {
      output.push(input[i]);
    } else {
      if (i + 1 < input.length) {
        // Only add if next is not empty
        if (input[i + 1]) {
          output.push(input[i]);
        }
      } else {
        // last element
        output.push(input[i]);
      }
    }
  }
  return output;
}
