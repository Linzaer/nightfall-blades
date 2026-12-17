import { badges, refreshBadges } from "./archive";
import { chapter } from "./chapter";
import { english, translate } from "./i18n";
import {
  exportProgress,
  historyFor,
  importProgress,
  maxBytes,
  parseTransfer,
  restoreLamp,
  type Lamp,
  type Transfer,
} from "./saves";

type Button = (label: string, click: () => void, cls: string) => string;
type Preview = { file: Transfer } | { backup: Lamp };

function describe(s: Lamp) {
  const date = s.savedAt
    ? new Date(s.savedAt).toLocaleString(english ? "en-GB" : "zh-CN", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      })
    : translate("旧版存档");
  return `${s.players.length}P　${translate(chapter[s.section].places[s.zone])}　Lv.${s.level}<b>${date}</b>`;
}
function message(err: unknown, fallback: string) {
  return err instanceof Error && err.message === "newer"
    ? "存档来自更新版本，请先升级游戏。"
    : fallback;
}

export function createSaveMenu(
  button: Button,
  refresh: (msg?: string) => void,
  exit: () => void,
  active: () => boolean,
) {
  let preview: Preview | undefined;
  let request = 0;
  function back() {
    request++;
    if (!preview) return exit();
    preview = undefined;
    refresh();
  }
  function download() {
    try {
      const json = exportProgress(badges.length);
      if (!json) return refresh("还没有石灯存档、成就或纪录可导出。");
      const link = document.createElement("a");
      link.download = "Nightfall-Blades-Save.json";
      link.href = URL.createObjectURL(
        new Blob([json], { type: "application/json" }),
      );
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
      refresh("已请求下载，请保管好 JSON 文件。");
    } catch (e) {
      refresh(message(e, "导出失败，请检查本地存档。"));
    }
  }
  function pick() {
    const id = ++request;
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json,application/json";
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file || !active() || id !== request) return;
      if (file.size > maxBytes)
        return refresh("文件过大，请选择不超过 512 KB 的存档。");
      try {
        const data = parseTransfer(await file.text(), badges.length);
        if (!active() || id !== request) return;
        preview = { file: data };
        refresh();
      } catch (e) {
        if (active() && id === request)
          refresh(message(e, "文件无效，原进度未变。"));
      }
    };
    input.click();
  }
  function apply() {
    if (!preview) return;
    try {
      if ("file" in preview) {
        importProgress(preview.file);
        refreshBadges();
      } else restoreLamp(preview.backup);
    } catch (e) {
      preview = undefined;
      return refresh(message(e, "写入失败，请检查浏览器空间和存档。"));
    }
    preview = undefined;
    refresh("进度已更新，返回江湖录即可续关。");
  }
  function screen() {
    const center = "row center";
    if (preview) {
      const importing = "file" in preview;
      const lamps = "file" in preview ? preview.file.lamps : [preview.backup];
      const stats =
        "file" in preview
          ? `<p>${translate("成就")}　${preview.file.badges.length}　　 ${translate("纪录条数")}　${Object.keys(preview.file.scores).length}</p>`
          : "";
      return {
        title: importing ? "导入预览" : "恢复预览",
        html:
          lamps
            .map(
              (s) => '<div class="row lamp-summary">' + describe(s) + "</div>",
            )
            .join("") +
          stats +
          (lamps.length ? "<p>将替换上方队伍的进度，并备份原存档。</p>" : "") +
          (importing ? "<p>成就合并，纪录保留最佳值。</p>" : "") +
          '<div class="grid">' +
          button("取消", back, center) +
          button(importing ? "确认导入" : "确认恢复", apply, center) +
          "</div>",
      };
    }
    const history = [1, 2]
      .map((n) => {
        let content = "";
        try {
          content = historyFor(n)
            .map((s) =>
              button(
                describe(s),
                () => {
                  request++;
                  preview = { backup: s };
                  refresh();
                },
                "row center lamp-summary",
              ),
            )
            .join("");
        } catch {
          content = "<p>备份无法读取。</p>";
        }
        return (
          '<div class="lamp-group"><h2>' +
          (n === 1 ? "单人备份" : "双人备份") +
          "</h2>" +
          (content || "<p>暂无备份</p>") +
          "</div>"
        );
      })
      .join("");
    return {
      title: "存档管理",
      html:
        "<p>导出当前石灯进度、成就和纪录。设备设置及本地备份不随文件转移。</p>" +
        '<div class="grid">' +
        button("导出存档", download, center) +
        button("导入存档", pick, center) +
        "</div>" +
        '<div class="lamp-history">' +
        history +
        "</div><p>每支队伍保留最近 3 份旧进度。选择备份可预览并恢复。</p>" +
        button("返回江湖录", back, center),
    };
  }
  return { screen, back };
}
