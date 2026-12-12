"use strict";

const EN_MONITOR = /^(?:please\s+)?(?:resume|continue|start|enable|turn on)\s+(?:(?:your|the)\s+)?(?:(?:automatic|continuous)\s+)?(?:supervision|monitoring)(?:\s+now)?$/i;
const ZH_MONITOR = /^(?:请\s*)?(?:现在\s*)?(?:先\s*)?(?:恢复|继续|启动|开启|开始)\s*(?:自动|持续)?\s*(?:监督|监听)$/;
const EN_SEND = /^(?:please\s+)?(?:notify|tell|ask|instruct|command)\s+(?:the\s+)?(?:target(?:\s+(?:agent|session))?|main\s+agent)(?:\s+(?:to|that)\s+|\s*:\s*)(.+)$/i;
const EN_SEND_WAIT = /^(?:please\s+)?(?:notify|tell|ask|instruct|command)\s+it\s+(?:to|that)\s+(.+)$/i;
const ZH_SEND = /^(?:请\s*)?(?:通知|告诉|让|请|指示)\s*(?:目标(?:\s*(?:Agent|代理|会话))?|主\s*(?:Agent|代理|会话))\s*[：:]?\s*(.+)$/i;
const ZH_SEND_WAIT = /^(?:请\s*)?(?:通知|告诉|让|请|指示)\s*它\s*[：:]?\s*(.+)$/;
const EN_WAIT = /^(?:when|once|after)\s+(?:the\s+)?(?:target(?:\s+(?:agent|session))?|main\s+agent)\s+(?:is|becomes)\s+idle\b[\s,:-]*/i;
const ZH_WAIT = /^(?:等(?:待)?|在)\s*(?:目标(?:\s*(?:Agent|代理|会话))?|主\s*(?:Agent|代理|会话))\s*空闲(?:时|后)?\s*[，,、]?\s*(?:再\s*)?/i;
const REPLY_LANGUAGE = /(?:[.。!！]\s+|。\s*)(?:please\s+)?(?:reply in (English|Chinese)|请?用(英文|英语|中文|汉语)回复)[.。!！]?$/i;

function combinedRequest(text) {
  if (typeof text !== "string" || !text.trim() || text.length > 8000 || /[?？\r\n]/.test(text)) return null;
  const language = REPLY_LANGUAGE.exec(text);
  const request = (language ? text.slice(0, language.index) : text).trim();
  const english = /^(.+?)\s*(?:,\s*(?:and\s+then\s+|then\s+|and\s+)?|\s+and\s+then\s+|\s+then\s+|\s+and\s+|;\s*)(.+)$/i.exec(request);
  const chinese = [
    /^(.+?)(后再|后)[，、；,]?\s*(?:再\s*)?(.+)$/.exec(request),
    /^(.+?)[，、；,]\s*(?:(然后|再|并在|并且|并)\s*)?(.+)$/.exec(request),
    /^(.+?)\s*(然后|再|并在|并且|并)\s*(.+)$/.exec(request),
  ].find(match => match && ZH_MONITOR.test(match[1].trim()));
  const zh = Boolean(chinese);
  if (!zh && (!english || !EN_MONITOR.test(english[1].trim()))) return null;
  const prefix = zh ? chinese[2] ?? "" : request.slice(english[1].length, request.length - english[2].length);
  const command = (zh ? `${prefix === "并在" ? "在" : ""}${chinese[3]}` : english[2]).trim();
  const wait = (zh ? ZH_WAIT : EN_WAIT).exec(command);
  const instruction = command.slice(wait?.[0].length ?? 0);
  const send = (zh ? ZH_SEND : EN_SEND).exec(instruction) || (wait && (zh ? ZH_SEND_WAIT : EN_SEND_WAIT).exec(instruction));
  if (!send) return null;
  const prompt = send[1].trim();
  if (!prompt || (zh ? /^(?:不要|别|不必|无需|是否|如果|假如|比如|例如)|[，、；。]\s*(?:再|并|然后)?\s*(?:暂停|停止|恢复|开启|启动|继续)\s*(?:监督|监听)/ : /^(?:not\b|do not\b|don't\b|if\b|whether\b|for example\b)|[,;.]\s*(?:and\s+|then\s+)?(?:pause|stop|resume|start|enable)\s+(?:monitoring|supervision)\b/i).test(prompt)) return null;
  return { prompt, waitForIdle: !!wait, afterResume: zh ? /^(?:再|然后|后再?)$/.test(prefix) : /\bthen\b/i.test(prefix), locale: /^(?:chinese|中文|汉语)$/i.test(language?.[1] ?? language?.[2] ?? "") ? "zh" : "en" };
}

module.exports = { combinedRequest };
