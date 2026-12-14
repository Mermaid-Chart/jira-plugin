import { h, render } from "https://esm.sh/preact";
import { useEffect, useState } from "https://esm.sh/preact/hooks";
import htm from "https://esm.sh/htm";
import { clearTokenAndClose } from "./reconnect.js";
const html = htm.bind(h);

function App() {
  const [accessToken, setAccessToken] = useState(null);
  // const [user, setUser] = useState(loggedUser);
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    window.AP.dialog.getButton("submit").hide();
    AP.dialog.getCustomData(function (customData) {
      console.log("customData");
      console.log(customData);
      // log.info("customData: ", customData);
      setAccessToken(customData.accessToken);
      setInitialized(true);
    });
  }, []);

  useEffect(() => {
    // window.AP.dialog.disableCloseOnSubmit();

    window.onmessage = function (e) {
      const action = e.data.action;
      switch (action) {
        case "cancel":
          break;

        case "logout":
          clearTokenAndClose({
            jwt: JWTToken,
            fetchImpl: fetch,
            close: (data) => AP.dialog.close(data),
          });
          break;

        case "save":
          console.log("save");
          // log.info("save: ", e.data.data);
          //setData((prev) => ({ ...prev, ...e.data.data }));
          AP.dialog.close({ chart: e.data.data, replace: false });

          break;
      }
          if (e.data.type === "mermaid-chart-jira-back" && action === "navigateBack") {
        AP.dialog.close();
      }
    };
  }, []);
  // if (!accessToken) {
  //   return html` <${Login} onLogin="${onLogin}" /> `;
  // }
  window.onload = function () {
    document.body.style.margin = "0";
  };
  if (!initialized) {
    return html`
      <div id="page-spinner">
        <img src="/spinner.svg" alt="Loading" />
      </div>
    `;
  }

  const buildUrl = (pathname) => {
    return `${MC_BASE_URL}/oauth/frame/?token=${accessToken}&redirect=${pathname}`;
  };

  // const iframeUrl = buildUrl(
  //   `/app/projects/${document.projectID}/diagrams/${document.documentID}/version/v.${document.major}.${document.minor}/edit`
  // );

  const iframeURL = buildUrl(`/app/plugins/confluence/select?pluginSource=jira`);
  console.log("buildUrl:", iframeURL);
  // log.info("buildUrl: ", iframeURL);

  if (iframeURL) {
    //<iframe src="${iframeURL}" name="${JSON.stringify(iframeData)}" />
    return html` <iframe src="${iframeURL}" name="" /> `;
  }
}

render(html` <${App} />`, document.getElementById("selector-content"));
