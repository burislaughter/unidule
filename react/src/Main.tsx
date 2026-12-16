/** @jsxImportSource @emotion/react */
import * as React from "react";
import { Backdrop, Box, Button, CircularProgress, Divider, Grid, Link, Typography } from "@mui/material";
import styled from "@emotion/styled";
import axios from "axios";
import { MediaCard } from "./MediaCard";
import { InformationCard } from "./InformationCard";
import { format, addDays, subDays, startOfDay, addHours } from "date-fns";
import { URL_BASE, channelParams } from "./const";
import { Tweet } from "react-twitter-widgets";
import Tab from "@mui/material/Tab";
import TabContext from "@mui/lab/TabContext";
import TabList from "@mui/lab/TabList";
import ChannelFillter from "./ChannelFillter";
import { Summary } from "./Summary";
import { ReadMe } from "./ReadMe";
import { useNavigate } from "react-router-dom";
import { HeaderBox, TabPanelEx } from "./styled";
import LinkPage from "./LinkPage";
import { DateComponents } from "./DateComponents";
import { PickerValue } from "@mui/x-date-pickers/internals";
import dayjs from "dayjs";
import ja from 'dayjs/locale/ja';
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";
dayjs.locale(ja);
dayjs.extend(utc)
dayjs.extend(timezone)
dayjs.tz.setDefault("Asia/Tokyo");


const buildDate = "2026.11.10";

export const getChannelInfo = (cis: any[], item: any): any => {
  const cid = channelParams[item.channel];

  if (cid === undefined || cid?.uid === "") {
    return {
      id: item.snippet.channelId,
      snippet: item.snippet.channelInfo?.snippet,
    };
  }

  return cis.find((x) => x.id == cid.uid);
};

export const getTwitterId = (channel: string): string => {
  const cid = channelParams[channel];
  return cid.twitter;
};

export const getChannelFromTwitterID = (tw: string): string => {
  for (let channel in channelParams) {
    const cid = channelParams[channel];
    if (cid.twitter == tw) {
      return channel;
    }
  }

  return "";
};

const VIDEO_LIST_URL = URL_BASE + "video_list?channel=all";
const VIDEO_LIST_BETWEEN_URL = URL_BASE + "video_list_between";

const CHANNEL_INFO_URL = URL_BASE + "channel_info";
const SCHEDULE_TWEET = URL_BASE + "schedule_tweet";
const SYSTEM_STATUS = URL_BASE + "system";
const INFORMATION = URL_BASE + "information";

function Main() {
  const { useState, useEffect } = React;
  const navigate = useNavigate(); // historyを用意する

  const [isLoaded, setLoaded] = useState<boolean>(false);
  const [channelInfo, setChannelInfo] = useState<any>();
  const [tabSelect, setTabSelect] = useState("1");
  const [systemStatus, setSystemStatus] = useState("");
  const [informations, setInformations] = useState<any[]>([]);
  const [permanentItems, setPermanentItems] = useState<any[]>([]);

  // 予定表ツイート
  const [scheduleTweet, setScheduleTweetList] = useState<any[]>([]);
  // 本日の配信予定 or 配信済み
  const [videoTodayList, setVideoTodayList] = useState<any[]>([]);
  // 明日以降
  const [videoFutureList, setVideoFutureList] = useState<any[]>([]);
  // 過去の配信 or 配信済み
  const [videoArchiveList, setVideoArchiveList] = useState<any[]>([]);

  // フィルタリング時のマスター
  const [videoTodayListMaster, setVideoTodayListMaster] = useState<any[]>([]);
  const [videoFutureListMaster, setVideoFutureListMaster] = useState<any[]>([]);
  const [videoArchiveListMaster, setVideoArchiveListMaster] = useState<any[]>([]);
  const [scheduleTweetListMaster, setScheduleTweetListMaster] = useState<any[]>([]);

  // コールバック中に参照したいのでrefオブジェクトを作成
  const videoTodayListRef = React.useRef<any[]>(undefined);
  const videoFutureLListRef = React.useRef<any[]>(undefined);
  const videoArchiveListRef = React.useRef<any[]>(undefined);
  const scheduleTweetListRef = React.useRef<any[]>(undefined);
  videoTodayListRef.current = videoTodayListMaster;
  videoFutureLListRef.current = videoFutureListMaster;
  videoArchiveListRef.current = videoArchiveListMaster;
  scheduleTweetListRef.current = scheduleTweetListMaster;

  const [sortSelect, setSortSelect] = useState<Set<string>>(new Set([]));
  const [startAt, setStartAt] = useState<string|undefined>("");
  const [endAt, setEndAt] = useState<string|undefined>("");
  const [changeStartAt, setChangeStartAt] = useState<PickerValue>();

  const createSukedule = (now:Date, ci_list: any, v_list: any[]) => {
    const archiveListMaster: React.SetStateAction<any[]> = [];
    const futureListMaster: React.SetStateAction<any[]> = [];
    const seasonsTodayList: React.SetStateAction<any[]> = [];
    const seasonsTodayFinishList: React.SetStateAction<any[]> = [];

    v_list.forEach((obj: any, index: number) => {
      let isToday = false;
      let isTodayFinished = false;
      let isFuture = false;
      let isArchive = false;
      let isTodayUpload = false;

      // 開始時刻が有効な場合
      if (obj.startAt) {
        // 本日の配信か、もっと未来の配信予定か、アーカイブor動画か
        // const now = new Date();
        // 日付変更を跨いでいた場合は昨日からカウント
        // 3:59 まで
        const ofsDay = now.getHours() < 4 ? -1 : 0;

        const startDt = addHours(startOfDay(addDays(now, ofsDay)), 4); // 本日の午前4時を取得
        const endDt = addDays(startDt, 1); // 本日の午前4時に1日を加算して本日の終わりを取得

        let dt_str = "";
        if (obj.startAt.indexOf("未定") == 0) {
          // dt_str = "未定";
          // isFuture = true;
          // 未定は表示しない
          return;
        } else {
          const dt = new Date(obj.startAt);
          dt_str = format(new Date(dt), "yyyy/MM/dd HH:mm");
          if (obj.liveBroadcastContent == "live") {
            // 配信中は問答無用で本日扱い
            isToday = true;
          } else if (startDt.getTime() > dt.getTime()) {
            // 過去
            isArchive = true;
          } else if (endDt.getTime() < dt.getTime()) {
            // 未来
            isFuture = true;
          } else if (obj.liveBroadcastContent == "none" && obj?.liveStreamingDetails?.actualEndTime != undefined) {
            // 本日の終了分
            dt_str = format(new Date(new Date(obj.liveStreamingDetails.actualEndTime)), "yyyy/MM/dd HH:mm");
            isTodayFinished = true;
          } else if (obj.liveStreamingDetails == undefined) {
            // 本日アップロードされた動画
            isTodayUpload = true;
          } else {
            // 本日
            isToday = true;
          }
        }

        // 動画とチャンネル情報の照合
        const ci = getChannelInfo(ci_list, obj);

        const card = (
          <Grid container size={{sm:4, md:3, lg:2 }}
            key={index + "-" + obj.channel}>
            <MediaCard
              imgUrl={obj.snippet.thumbnails.maxres?.url ? obj.snippet.thumbnails.maxres?.url : obj.snippet.thumbnails.medium?.url}
              videoId={obj.id}
              title={obj.snippet?.title}
              description={obj.snippet?.description}
              startDateTime={dt_str}
              status={obj.liveBroadcastContent}
              isTodayFinished={isTodayFinished}
              isTodayUpload={isTodayUpload}
              isToday={isToday}
              channelInfo={ci}
              isMemberOnly={obj.isMemberOnly == true}
            ></MediaCard>
          </Grid>
        );

        if (isArchive) {
          archiveListMaster.push(card);
        } else if (isFuture) {
          futureListMaster.unshift(card);
        } else if (isTodayFinished) {
          seasonsTodayFinishList.unshift(card);
        } else if (isTodayUpload) {
          seasonsTodayFinishList.push(card);
        } else {
          seasonsTodayList.unshift(card);
        }
      }
    });

    const todayListMaster = seasonsTodayList.concat(seasonsTodayFinishList);
    return { archiveListMaster, futureListMaster, todayListMaster };
  };

  // フィルターリセット
  const resetBtnClickCB = React.useCallback(() => {
    setVideoTodayList((vl) => videoTodayListRef!.current!);
    setVideoFutureList((fl) => videoFutureLListRef!.current!);
    setVideoArchiveList((vl) => videoArchiveListRef!.current!);
    setScheduleTweetList((sl) => scheduleTweetListRef!.current!);

    setSortSelect((_s) => {
      _s.clear();
      return _s;
    });
  }, []);

  // フィルター系ボタンが押された時のコールバック
  const fillterBtnClickCB = React.useCallback(
    (channel: string) => {
      if (sortSelect.has(channel)) {
        sortSelect?.delete(channel);
      } else {
        sortSelect?.add(channel);
      }
      setSortSelect(sortSelect);

      if (sortSelect.size == 0) {
        resetBtnClickCB();
      } else {
        // フィルタイング結果を反映
        const vl = videoTodayListRef!.current!;
        setVideoTodayList(vl.filter((x) => sortSelect.has(x.key.split("-")[1])));
        const fl = videoFutureLListRef!.current!;
        setVideoFutureList(fl.filter((x) => sortSelect.has(x.key.split("-")[1])));
        const al = videoArchiveListRef!.current!;
        setVideoArchiveList(al.filter((x) => sortSelect.has(x.key.split("-")[1])));
        const tl = scheduleTweetListRef!.current!;
        setScheduleTweetList(tl.filter((x) => sortSelect.has(getChannelFromTwitterID(x.UserName))));
      }
    },
    [resetBtnClickCB, setSortSelect, sortSelect]
  );

  useEffect(() => {
    const controller = new AbortController();

    axios.defaults.headers.post["Content-Type"] = "application/json;charset=utf-8";
    axios.defaults.headers.post["Access-Control-Allow-Origin"] = "*";

    const axiosInstance = axios.create({
      withCredentials: false,
      headers: {
        "Content-Type": "application/json",
      },
    });

    const promise1 = axiosInstance.get(CHANNEL_INFO_URL, {
      signal: controller.signal,
    });
    
    const promise2 = (startAt == "" && endAt == "") ?
      axiosInstance.get(VIDEO_LIST_URL, {
        signal: controller.signal,
      })
      :
      axiosInstance.get(VIDEO_LIST_BETWEEN_URL, {
        signal: controller.signal,
        params:{
          channel:"all",
          start_at:startAt+"Z",
          end_at:endAt+"Z"
        }
      })

    const promise3 = (endAt == "" ) ?
      axiosInstance.get(SCHEDULE_TWEET, {
        signal: controller.signal,
      })
      :
      axiosInstance.get(SCHEDULE_TWEET, {
        signal: controller.signal,
        params:{
          target_at:endAt+"Z"
        }
      })

    const promise4 = axiosInstance.get(SYSTEM_STATUS, {
      signal: controller.signal,
    });
    const promise5 = (endAt == "" ) ?
      axiosInstance.get(INFORMATION, {
        signal: controller.signal
      })
      :
      axiosInstance.get(INFORMATION, {
        signal: controller.signal,
        params:{
          target_at:endAt+"Z"
        }
      });

    Promise.all([promise1, promise2, promise3, promise4, promise5]).then(function (values) {
      const { data: ci_data, status: ci_status } = values[0];
      // チャンネル情報
      setChannelInfo(ci_data);

      const { data: t_data, status: t_status } = values[2];
      const { data: v_data, status: v_status } = values[1];
      const tmp_v_date = v_data.filter((item: any) => {
        if (item.isDeleted === "true") {
          return false;
        }

        if (item.startAt.indexOf("未定") == 0) {
          return true;
        }

        // 過去分表示の場合は全てパス
        if(startAt != "" && endAt != ""){
          return true;
        }

        const t1 = new Date(item.startAt);
        const t2 = subDays(new Date(), 7);
        return t1 > t2;
      });

      // 取得した動画一覧をリストに格納
      const now = (endAt)? dayjs(endAt).toDate() : new Date();
      const { archiveListMaster, futureListMaster, todayListMaster } = createSukedule(now, ci_data, tmp_v_date);

      // 件数を減らす
      // 直近一週間分
      setVideoTodayListMaster(todayListMaster.concat());
      setVideoFutureListMaster(futureListMaster.concat());
      setVideoArchiveListMaster(archiveListMaster.concat());
      setScheduleTweetListMaster(t_data.concat()); // ツイート
      // 本日の配信は先行でこの時点で入れる
      setVideoTodayList(todayListMaster);
      setVideoFutureList(futureListMaster);
      setVideoArchiveList(archiveListMaster);
      setScheduleTweetList(t_data); // ツイート

      const { data: s_data, status: s_status } = values[3];
      setSystemStatus(s_data.mode);

      // おしらせの中から限定と恒常を分離
      const { data: i_data, status: i_status } = values[4];

      i_data.sort( (a: any, b: any) => {
        // ソートオーダーが互いにない場合
        if(a.sortOrder == undefined && b.sortOrder == undefined)
          return 0;
        if(a.sortOrder == undefined)
          return 1;
        if(b.sortOrder == undefined)
          return -1;

        return b.sortOrder - a.sortOrder;
      })

      const i_data_filterd = i_data.filter((item: any) => {
        const ret = item.isPermanent != true;
        return ret;
      });
      setInformations(i_data_filterd);

      setPermanentItems(i_data.filter((item: any) => {
          return item.isPermanent == true;
        }
      ));


      setLoaded(true);
      console.log("read ok");
    });

    return () => {
      controller.abort();
    };
  }, [startAt,endAt]);

  // タブのコールバック
  const onChangeTab = (event: React.SyntheticEvent, newValue: string) => {
    setTabSelect(newValue);
  };

  const GodName = (): string => {
    const r = Math.floor((Math.random() - 0.01) * 3);
    const names = ["神白ななせさん", "GOD神白", "神ちゃん"];
    return names[r];
  };

  // 過去分取得の開始日時
  const handlePastStart = (newValue:PickerValue)=> {
    setChangeStartAt(newValue)
  }
  

  const handlePast = ()=> {
    if(changeStartAt == undefined || changeStartAt == null)
      return;

    const utc_date = changeStartAt.add(1,'d').add(4,'h').tz('utc')
    
    setEndAt(utc_date.format("YYYY-MM-DDTHH:mm:ss"))
    setStartAt(utc_date.add(-7,'d').format("YYYY-MM-DDTHH:mm:ss"))
  }
 

  return (
    <Box sx={{ background: "linear-gradient(135deg, #FFF6F3,#E7FDFF)", paddingTop: "64px" }}>
      <Backdrop sx={{ color: "#fff", zIndex: 1000 }} open={!isLoaded}>
        <CircularProgress sx={{ color: "#FFC84F" }} size="8rem" />
      </Backdrop>

      <Box sx={{ padding: "10px", overflow: "hidden", minHeight: "100vh" }}>
        <Typography align="center" fontFamily="'RocknRoll One'" mx={1} sx={{ fontSize: "14vw" }}>
          ゆにじゅ～る
        </Typography>
        <Typography sx={{ textAlign: "right", fontSize: "0.9rem" }}>ゆにれいど！[非公式]ファンメイドスケジューラー</Typography>
        <Typography sx={{ textAlign: "right", fontSize: "0.75rem" }}>build {buildDate}</Typography>
        <Typography sx={{ textAlign: "right", fontSize: "0.75rem", marginBottom: "4px" }}>
          お問い合わせ <Link href="https://x.com/unidule_support">@unidule_support</Link>
        </Typography>
        <Typography sx={{ textAlign: "right", fontSize: "0.75rem", marginBottom: "4px" }}>
          管理人 <Link href="https://x.com/distant_zz">@distant_zz</Link>
        </Typography>

        {/* "online" */}
        {isLoaded && systemStatus == "online" && (
          <>
            <TabContext value={tabSelect}>
              <Box sx={{ borderBottom: 1, borderColor: "divider" }}>
                <TabList onChange={onChangeTab} aria-label="タブメニュー" variant="scrollable" scrollButtons="auto">
                  <Tab label="LIVE" value="1" />
                  <Tab
                    label="VOICE BUTTON"
                    value="2"
                    onClick={() => {
                      navigate("/sp/voice_button");
                    }}
                    sx={{
                      color: "#0371D6",
                      textDecoration: "underline",
                    }}
                  />
                  {/* <Tab
                    label="Roulette"
                    value="3"
                    onClick={() => {
                      navigate("/sp/roulette");
                    }}
                    sx={{
                      color: "#0371D6",
                      textDecoration: "underline",
                    }}
                  /> */}

                  <Tab label="SUMMARY" value="4" />
                  <Tab label="LINKS" value="5" />
                  <Tab label="README" value="6" />
                </TabList>
              </Box>
              <TabPanelEx value="1">
                {/* ソートボタン */}
                <ChannelFillter channelInfo={channelInfo} fillterBtnClickCB={fillterBtnClickCB} sortSelect={sortSelect} resetBtnClickCB={resetBtnClickCB} />
              </TabPanelEx>
              <TabPanelEx value="4">
                {/* サマリー */}
                <Summary channelInfo={channelInfo} />
              </TabPanelEx>
              <TabPanelEx value="5">
                {/* Readme */}
                <LinkPage />
              </TabPanelEx>
              <TabPanelEx value="6">
                {/* Readme */}
                <ReadMe />
              </TabPanelEx>
            </TabContext>

            <Box my={1}>
              <Divider></Divider>
            </Box>

            {/* 過去分取得 */}
            {/* startAt,endAt */}
            <Box my={1} sx={{ display: 'flex' }}>
              <Box sx={{ml:2}}>
                <DateComponents label="この日の状態" onChange={handlePastStart}></DateComponents>
              </Box>
              <Button  variant="contained" color="info" sx={{ml:2}} onClick={handlePast}>過去を見る</Button>
            </Box>

            <Box my={1}>
              <Divider></Divider>
            </Box>

            <HeaderBox sx={{ backgroundColor: "#00C070 !important" }}>本日の配信 ～04:00まで</HeaderBox>
            {/* 本日の配信、動画リスト */}
            {videoTodayList.length != 0 && (
              <Box sx={{ flexGrow: 1, width: "100%", margin: "0px auto", minHeight: "40px" }}>
                <Grid container spacing={4}>
                  {videoTodayList}
                </Grid>
              </Box>
            )}
            {videoTodayList.length == 0 && (
              <Box sx={{ minHeight: "140px" }}>
                <Box py={1} px={2}>
                  <Typography sx={{ fontSize: "0.75rem" }}>そこ(Youtube)に無ければ(ゆにじゅ～るには)無いですね</Typography>
                  <Typography sx={{ fontSize: "0.75rem" }}>各自のXにはあるかもしれません</Typography>
                  <Typography sx={{ fontSize: "0.75rem" }}>なお外部コラボは手動で追加しています</Typography>
                </Box>
              </Box>
            )}

            {informations.length > 0 && (
              <>
                <HeaderBox sx={{ backgroundColor: "#AAC3F1 !important", marginTop: "20px !important", color: "#ffffff  !important" }}>インフォメーション</HeaderBox>

                {(function () {
                  const list = [];
                  for (let i = 0; i < informations.length; i++) {
                    const info = informations[i];
                    list.push(
                      <Grid key={i} 
                         container size={{sm:6, md:4, lg:3 }}
                      >
                        <InformationCard key={i} title={info.title} detail={info.detail} imgUrl={info.image} url={info.url} startDateTime={info.startAt} endDateTime={info.endAt}></InformationCard>
                      </Grid>
                    );
                  }
                  return (
                    <Box sx={{ flexGrow: 1, width: "100%", margin: "20px auto" }}>
                      <Grid container spacing={4}>
                        {list}
                      </Grid>
                    </Box>
                  );
                })()}
              </>
            )}

            {/* 恒常Voice グッズ */}
            {permanentItems.length > 0 && (
              <>
                <HeaderBox sx={{ backgroundColor: "#84a1ff !important", marginTop: "20px !important", color: "#ffffff  !important" }}>恒常グッズ/ヴォイス</HeaderBox>

                {(function () {
                  const list = [];
                  for (let i = 0; i < permanentItems.length; i++) {
                    const info = permanentItems[i];
                    list.push(
                      <Grid key={i} 
                         container size={{sm:6, md:4, lg:3 }}
                      >
                        <InformationCard key={i} title={info.title} detail={info.detail} imgUrl={info.image} url={info.url} startDateTime={info.startAt} isPermanent={true} ></InformationCard>
                      </Grid>
                    );
                  }
                  return (
                    <Box sx={{ flexGrow: 1, width: "100%", margin: "20px auto" }}>
                      <Grid container spacing={4}>
                        {list}
                      </Grid>
                    </Box>
                  );
                })()}              
              </>
            )}

            <HeaderBox sx={{ backgroundColor: "#3f3f3f !important", marginTop: "20px !important" }}>X(Twitter)の予定表</HeaderBox>
            {scheduleTweet.length != 0 && (
              <Box sx={{ flexGrow: 1, width: "100%", margin: "20px auto" }}>
                <Grid container spacing={4}>
                  {(() => {
                    const ret = [];
                    for (let item of scheduleTweet) {
                      // https://twitter.com/GunjoRoman/status/1802985228325052782
                      const spl = item.LinkToTweet.split("/status/");
                      const id = spl[1];
                      ret.push(
                        <Grid key={id} size={{sm:6, md:4, lg:3 }}>
                          <Tweet tweetId={id} options={{ lang: "Ja", width: "auto" }} />
                        </Grid>
                      );
                    }

                    return ret;
                  })()}
                </Grid>
              </Box>
            )}

            <HeaderBox>明日以降の配信 / プレミア公開</HeaderBox>
            {/* 本日以降の配信、動画リスト */}
            <Box sx={{ flexGrow: 1, width: "100%", margin: "20px auto" }}>
              <Grid container spacing={4}>
                {videoFutureList}
              </Grid>
            </Box>

            <HeaderBox sx={{ backgroundColor: "#F28020 !important" }}>過去7日分のアーカイブ / 動画</HeaderBox>
            {/* 過去の配信、動画リスト */}
            <Box sx={{ flexGrow: 1, width: "100%", margin: "20px auto" }}>
              <Grid container spacing={4}>
                {videoArchiveList}
              </Grid>
            </Box>
          </>
        )}

        {systemStatus != ""  &&  systemStatus != "online" && (
          <Box
            sx={{
              marginTop: "60px",
            }}
          >
            <Typography sx={{ textAlign: "center" }}>＼ぺこり／</Typography>
            <Box
              sx={{
                display: "flex",
                justifyContent: "center",
              }}
            >
              <img src={`ojigi_animal_neko.png`} loading="lazy" width="20%" />
            </Box>
            <Typography sx={{ textAlign: "center" }}>現在、システムメンテナンス中です</Typography>
            <Typography sx={{ textAlign: "center" }}>ご迷惑をおかけします</Typography>
          </Box>
        )}
      </Box>
    </Box>
  );
}

export default Main;
