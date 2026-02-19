import * as path from "path";
import * as fs from "fs";
import * as https from "https";
import * as child_process from "child_process";
import { workspace, ExtensionContext, window, ProgressLocation } from "vscode";
import {
  LanguageClient,
  LanguageClientOptions,
  ServerOptions,
} from "vscode-languageclient/node";

const GITHUB_REPO = "jsvitolo/scip-elixir";
let client: LanguageClient | undefined;
let outputChannel = window.createOutputChannel("SCIP Elixir");

export async function activate(context: ExtensionContext) {
  const serverCommand = await resolveServerPath(context);

  if (!serverCommand) {
    return;
  }

  const serverOptions: ServerOptions = {
    command: serverCommand,
    args: ["lsp"],
  };

  const clientOptions: LanguageClientOptions = {
    documentSelector: [
      { scheme: "file", language: "elixir" },
      { scheme: "file", language: "eex" },
      { scheme: "file", language: "html-eex" },
    ],
    outputChannel,
  };

  client = new LanguageClient(
    "scipElixir",
    "SCIP Elixir",
    serverOptions,
    clientOptions
  );

  client.start();
}

export function deactivate(): Thenable<void> | undefined {
  if (!client) {
    return undefined;
  }
  return client.stop();
}

async function resolveServerPath(
  context: ExtensionContext
): Promise<string | undefined> {
  // 1. User-configured path
  const config = workspace.getConfiguration("scipElixir");
  const configPath = config.get<string>("serverPath", "");
  if (configPath) {
    return configPath;
  }

  // 2. Check PATH
  if (isCommandAvailable("scip-elixir")) {
    return "scip-elixir";
  }

  // 3. Check previously downloaded binary
  const installDir = path.join(context.globalStorageUri.fsPath, "server");
  const binaryPath = path.join(installDir, "bin", "scip-elixir");
  if (fs.existsSync(binaryPath)) {
    return binaryPath;
  }

  // 4. Offer to download
  const choice = await window.showInformationMessage(
    "scip-elixir LSP server not found. Download it automatically?",
    "Download",
    "Configure Path",
    "Cancel"
  );

  if (choice === "Download") {
    const downloaded = await downloadServer(installDir);
    if (downloaded) {
      return binaryPath;
    }
  } else if (choice === "Configure Path") {
    await workspace
      .getConfiguration("scipElixir")
      .update("serverPath", "", true);
    window.showInformationMessage(
      'Set "scipElixir.serverPath" in settings, then reload the window.'
    );
  }

  return undefined;
}

function isCommandAvailable(command: string): boolean {
  try {
    const cmd = process.platform === "win32" ? "where" : "which";
    child_process.execSync(`${cmd} ${command}`, { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

function getPlatformAsset(): string | undefined {
  const arch = process.arch;
  const platform = process.platform;

  if (platform === "darwin" && arch === "arm64") {
    return "darwin-arm64";
  }
  if (platform === "linux" && arch === "x64") {
    return "linux-amd64";
  }

  return undefined;
}

async function downloadServer(installDir: string): Promise<boolean> {
  const platformAsset = getPlatformAsset();

  if (!platformAsset) {
    window.showErrorMessage(
      `scip-elixir does not have a pre-built binary for ${process.platform}-${process.arch}.`
    );
    return false;
  }

  return window.withProgress(
    {
      location: ProgressLocation.Notification,
      title: "SCIP Elixir",
      cancellable: false,
    },
    async (progress) => {
      try {
        progress.report({ message: "Fetching latest release..." });
        const version = await getLatestVersion();
        const assetName = `scip-elixir-${version}-${platformAsset}.tar.gz`;
        const url = `https://github.com/${GITHUB_REPO}/releases/download/${version}/${assetName}`;

        progress.report({ message: `Downloading ${version}...` });

        fs.mkdirSync(installDir, { recursive: true });
        const tarPath = path.join(installDir, assetName);

        await downloadFile(url, tarPath);

        progress.report({ message: "Extracting..." });
        child_process.execSync(`tar xzf "${tarPath}" -C "${installDir}"`, {
          stdio: "ignore",
        });
        fs.unlinkSync(tarPath);

        // Ensure binary is executable
        const binaryPath = path.join(installDir, "bin", "scip-elixir");
        fs.chmodSync(binaryPath, 0o755);

        outputChannel.appendLine(`scip-elixir ${version} installed to ${installDir}`);
        return true;
      } catch (err: any) {
        window.showErrorMessage(
          `Failed to download scip-elixir: ${err.message}`
        );
        outputChannel.appendLine(`Download error: ${err.message}`);
        return false;
      }
    }
  );
}

function getLatestVersion(): Promise<string> {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: "api.github.com",
      path: `/repos/${GITHUB_REPO}/releases/latest`,
      headers: { "User-Agent": "vscode-scip-elixir" },
    };

    https.get(options, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        try {
          const release = JSON.parse(data);
          resolve(release.tag_name);
        } catch (e) {
          reject(new Error("Failed to parse release info"));
        }
      });
      res.on("error", reject);
    });
  });
}

function downloadFile(url: string, dest: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(dest);
    const request = (url: string) => {
      https.get(url, { headers: { "User-Agent": "vscode-scip-elixir" } }, (res) => {
        if (res.statusCode === 302 || res.statusCode === 301) {
          request(res.headers.location!);
          return;
        }
        if (res.statusCode !== 200) {
          reject(new Error(`Download failed with status ${res.statusCode}`));
          return;
        }
        res.pipe(file);
        file.on("finish", () => {
          file.close();
          resolve();
        });
      }).on("error", (err) => {
        fs.unlinkSync(dest);
        reject(err);
      });
    };
    request(url);
  });
}
