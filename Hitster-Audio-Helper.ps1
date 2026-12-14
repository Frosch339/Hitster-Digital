        Session selected;
        float original;
        long fadeStart, lastContact;
        bool running = true;
        public LocalHelper(string secret) { token = secret; }
        long Now { get { return clock.ElapsedMilliseconds; } }
        void Restore() {
            if(selected == null) return;
            try { selected.SetLevel(original); }
            catch(Exception e) { Console.WriteLine("Lautstaerke bitte im Mixer kontrollieren: " + e.Message); }
            finally { selected = null; }
        }
        void Tick() {
            if(selected == null) return;
            long elapsed = Now - fadeStart;
            // Fail-safe: never intentionally leave Chrome silent indefinitely.
            if(elapsed >= 3600) { Restore(); return; }
            double x = Math.Min(1.0, elapsed / 1600.0);
            double eased = x*x*(3-2*x);
            try { selected.SetLevel((float)(original*(1-eased))); }
            catch { Restore(); }
        }
        string Fade() {
            if(selected != null) return "{\"ok\":true,\"state\":\"fading\"}";
            Session[] all = SessionFinder.ActiveMusicSessions();
            List<Session> chrome = new List<Session>();
            foreach(Session s in all) if(s.Name.Equals("chrome",StringComparison.OrdinalIgnoreCase)) chrome.Add(s);
            if(chrome.Count != 1) return "{\"ok\":false,\"state\":\"no-unique-chrome\"}";
            float initial=chrome[0].Level;
            if(initial<=0f || chrome[0].Muted) return "{\"ok\":false,\"state\":\"audio-error\"}";
            original=initial;
            selected=chrome[0];
            fadeStart=Now;
            Console.WriteLine("Fade-out gestartet; urspruengliche Lautstaerke: " + Math.Round(original*100) + "%");
            return "{\"ok\":true,\"state\":\"fading\"}";
        }
        static void Respond(NetworkStream stream,int code,string body,bool cors) {
            string phrase=code==200?"OK":code==204?"No Content":code==403?"Forbidden":code==404?"Not Found":"Bad Request";
            byte[] data=Encoding.UTF8.GetBytes(body);
            string headers="HTTP/1.1 "+code+" "+phrase+"\r\nConnection: close\r\nCache-Control: no-store\r\nContent-Type: application/json\r\nContent-Length: "+data.Length+"\r\n";
            if(cors) headers+="Access-Control-Allow-Origin: "+Origin+"\r\nVary: Origin\r\nAccess-Control-Allow-Methods: GET, POST, OPTIONS\r\nAccess-Control-Allow-Headers: X-Hitster-Token\r\nAccess-Control-Allow-Private-Network: true\r\n";
            byte[] prefix=Encoding.ASCII.GetBytes(headers+"\r\n");
            stream.Write(prefix,0,prefix.Length); if(data.Length>0)stream.Write(data,0,data.Length);
        }
        void Handle(TcpClient client) {
            using(client) using(NetworkStream stream=client.GetStream()) {
                stream.ReadTimeout=200; stream.WriteTimeout=200;
                List<byte> bytes=new List<byte>();
                long until=Now+300;
                while(bytes.Count<8192 && Now<until) {
                    int b=stream.ReadByte(); if(b<0) return; bytes.Add((byte)b);
                    int n=bytes.Count;
                    if(n>=4 && bytes[n-4]==13 && bytes[n-3]==10 && bytes[n-2]==13 && bytes[n-1]==10) break;
                }
                int size=bytes.Count;
                if(size<4 || bytes[size-4]!=13 || bytes[size-3]!=10 || bytes[size-2]!=13 || bytes[size-1]!=10) return;
                string[] lines=Encoding.ASCII.GetString(bytes.ToArray()).Split(new string[]{"\r\n"},StringSplitOptions.None);
                string[] req=lines[0].Split(' ');
                if(req.Length!=3) return;
                Dictionary<string,string> h=new Dictionary<string,string>(StringComparer.OrdinalIgnoreCase);
                for(int i=1;i<lines.Length;i++) { int p=lines[i].IndexOf(':'); if(p>0) h[lines[i].Substring(0,p).Trim()]=lines[i].Substring(p+1).Trim(); }
                string origin,host,secret;
                if(!h.TryGetValue("Origin",out origin)||origin!=Origin||!h.TryGetValue("Host",out host)||host!="127.0.0.1:"+Port) { Respond(stream,403,"{}",false); return; }
                if(req[1]!="/status"&&req[1]!="/fade"&&req[1]!="/restore"&&req[1]!="/stop") { Respond(stream,404,"{}",true); return; }
                if(req[0]=="OPTIONS") { Respond(stream,204,"",true); return; }
                if(!h.TryGetValue("X-Hitster-Token",out secret)||secret!=token) { Respond(stream,403,"{}",true); return; }
                if(h.ContainsKey("Transfer-Encoding") || (h.ContainsKey("Content-Length") && h["Content-Length"]!="0")) { Respond(stream,400,"{}",true); return; }
                lastContact=Now;
                string body="{\"ok\":true}";
                if(req[0]=="GET" && req[1]=="/status") body=selected==null?"{\"ok\":true,\"state\":\"ready\"}":"{\"ok\":true,\"state\":\"fading\"}";
                else if(req[0]=="POST" && req[1]=="/fade") { try { body=Fade(); } catch { Restore(); body="{\"ok\":false,\"state\":\"audio-error\"}"; } }
                else if(req[0]=="POST" && req[1]=="/restore") Restore();
                else if(req[0]=="POST" && req[1]=="/stop") { Restore(); running=false; }
                else { Respond(stream,404,"{}",true); return; }
                Respond(stream,200,body,true);
            }
        }
        public void Run() {
            TcpListener server=new TcpListener(IPAddress.Loopback,Port);
            server.Start(); lastContact=Now;
            Console.WriteLine("Hitster Audio Helper bereit. Nur lokale Verbindung, keine Spotify-API.");
            try {
                while(running && Now-lastContact<180000) {
                    Tick();
                    if(server.Pending()) { try { Handle(server.AcceptTcpClient()); } catch(Exception e) { Console.WriteLine("Lokale Anfrage: "+e.Message); } }
                    else Thread.Sleep(20);
                }
            } finally { Restore(); server.Stop(); }
        }
    }
}

'@
    $helper = New-Object HitsterFade.LocalHelper -ArgumentList $secret
    $helper.Run()
} catch {
    Write-Warning $_.Exception.Message
    [void](Read-Host 'Enter zum Schliessen')
} finally {
    if ($owns) { $mutex.ReleaseMutex() }
    $mutex.Dispose()
}
