// Haemu / cosine-weighted diffuse path tracer. No external runtime or ray library.
// Input is the array of bilinear surface charts written by tools/bake.mjs.
// First layer: square-root encoded indirect radiance and first-hit sky visibility.
// Second: world-space irradiance gradient and near-field obstruction.
#include <algorithm>
#include <array>
#include <atomic>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <fstream>
#include <limits>
#include <numeric>
#include <thread>
#include <vector>

struct V {
    float x, y, z;
    float operator[](int i) const { return i==0?x:i==1?y:z; }
    V operator+(V b) const {return {x+b.x,y+b.y,z+b.z};}
    V operator-(V b) const {return {x-b.x,y-b.y,z-b.z};}
    V operator*(float a) const {return {x*a,y*a,z*a};}
    V operator*(V b) const {return {x*b.x,y*b.y,z*b.z};}
};
inline float dot(V a,V b) {return a.x*b.x+a.y*b.y+a.z*b.z;}
inline V cross(V a,V b){return {a.y*b.z-b.y*a.z,a.z*b.x-b.z*a.x,a.x*b.y-b.x*a.y};}
inline V unit(V a){return a*(1.f/std::sqrt(std::max(dot(a,a),1e-20f)));}
inline V vmin(V a,V b){return {std::min(a.x,b.x),std::min(a.y,b.y),std::min(a.z,b.z)};}
inline V vmax(V a,V b){return {std::max(a.x,b.x),std::max(a.y,b.y),std::max(a.z,b.z)};}
inline V lerp(V a,V b,float s){return a+(b-a)*s;}
inline V interp(const V* q,float s,float t){return lerp(lerp(q[0],q[1],s),lerp(q[3],q[2],s),t);}
struct Chart {float x,y,w,h; V p[4],n[4],rho;};
static_assert(sizeof(Chart)==31*sizeof(float),"Unexpected float padding");
struct Box {
    V a={1e30f,1e30f,1e30f},b={-1e30f,-1e30f,-1e30f};
    void grow(V x){a=vmin(a,x);b=vmax(b,x);}
    void grow(const Box& o){a=vmin(a,o.a);b=vmax(b,o.b);}
    float area() const {V s=b-a;return s.x*s.y+s.x*s.z+s.y*s.z;}
};
struct Tri {V v,e1,e2,n,rho;};
struct Exterior {V a,b,c,rho;};
static_assert(sizeof(Exterior)==12*sizeof(float),"Unexpected exterior triangle padding");
struct Item {Box box; V center; int id;};
struct Node {Box box; int left=0,right=0,begin=0,end=0;};
struct Hit {float t; int id;};
constexpr float epsilon=0.0014f;
struct Ray {
    V o,d,inv;
    static float reciprocal(float v){return std::abs(v)>1e-16f?1.f/v:1e16f;}
    Ray(V p,V dir):o(p),d(dir),inv{reciprocal(dir.x),reciprocal(dir.y),reciprocal(dir.z)}{}
    float distance(const Box& box,float maxT) const {
        V a=(box.a-o)*inv,b=(box.b-o)*inv;
        V lo=vmin(a,b),hi=vmax(a,b);
        float t0=std::max(std::max(lo.x,lo.y),std::max(lo.z,epsilon));
        float t1=std::min(std::min(hi.x,hi.y),std::min(hi.z,maxT));
        return t0<=t1?t0:1e30f;
    }
};

// Surface-area heuristic, with contiguous triangle storage in each leaf.
struct Scene {
    std::vector<Tri> triangles;
    std::vector<Node> nodes;
    std::vector<Item> items;
    void emit(V a,V b,V c,V rho) {
        V e=b-a,f=c-a,n=cross(e,f);
        if(dot(n,n)<3.e-8f) return;
        Box box;box.grow(a);box.grow(b);box.grow(c);
        items.push_back({box,(a+b+c)*(1/3.f),(int)triangles.size()});
        triangles.push_back({a,e,f,unit(n),rho});
    }
    int build(int begin,int end,int depth=0) {
        Box bounds,centers;
        for(int i=begin;i<end;i++){bounds.grow(items[i].box);centers.grow(items[i].center);}
        const int index=(int)nodes.size();
        nodes.push_back({bounds,0,0,begin,end});
        if(end-begin<=5 || depth>=40) return index;
        constexpr int count=12;
        struct Bin {Box b; int n=0;};
        float best=(end-begin-1)*bounds.area(),split=0;
        int dim=-1;
        for(int k=0;k<3;k++){
            float origin=centers.a[k],span=centers.b[k]-origin;
            if(span<0.0001f) continue;
            Bin bins[count];
            for(int i=begin;i<end;i++){
                int s=std::clamp((int)((items[i].center[k]-origin)*count/span),0,count-1);
                bins[s].b.grow(items[i].box);bins[s].n++;
            }
            float suffix[count]={}; Box right,left; int nr=0,nl=0;
            for(int s=count-1;s>0;s--){
                right.grow(bins[s].b);nr+=bins[s].n;
                suffix[s]=nr>0?right.area()*nr:0;
            }
            for(int s=0;s<count-1;s++){
                left.grow(bins[s].b);nl+=bins[s].n;
                if(!nl || nl==end-begin)continue;
                float cost=left.area()*nl+suffix[s+1];
                if(cost<best){best=cost;dim=k;split=origin+span*(s+1)/count;}
            }
        }
        if(dim<0) return index;
        int mid=(int)(std::partition(items.begin()+begin,items.begin()+end,
                        [=](const Item&i){return i.center[dim]<split;})-items.begin());
        if(mid<=begin||mid>=end)return index;
        int left=build(begin,mid,depth+1),right=build(mid,end,depth+1);
        nodes[index].left=left;nodes[index].right=right;
        return index;
    }
    void prepare(const std::vector<Chart>& charts,const std::vector<Exterior>& exterior) {
        for(const auto& leaf:exterior)emit(leaf.a,leaf.b,leaf.c,leaf.rho);
        for(const Chart& c:charts){
            emit(c.p[0],c.p[1],c.p[2],c.rho);
            emit(c.p[0],c.p[2],c.p[3],c.rho);
        }
        build(0,(int)items.size());
        auto source=triangles;
        for(int i=0;i<(int)items.size();i++)triangles[i]=source[items[i].id];
        items.clear();items.shrink_to_fit();
    }
    template<bool any=false>
    Hit trace(const Ray& r) const {
        Hit h={100.f,-1};
        struct Entry{int node;float t;};
        Entry stack[48]; int sp=0;
        stack[sp++]={0,0.f};
        while(sp) {
            auto entry=stack[--sp];
            if(entry.t>h.t)continue;
            const Node& node=nodes[entry.node];
            if(node.left) {
                float x=r.distance(nodes[node.left].box,h.t),y=r.distance(nodes[node.right].box,h.t);
                if(x<y){
                    if(y<h.t)stack[sp++]={node.right,y};
                    if(x<h.t)stack[sp++]={node.left,x};
                }else{
                    if(x<h.t)stack[sp++]={node.left,x};
                    if(y<h.t)stack[sp++]={node.right,y};
                }
            }else for(int i=node.begin;i<node.end;i++){
                const Tri& tri=triangles[i];
                V p=cross(r.d,tri.e2);
                float det=dot(tri.e1,p);
                if(std::abs(det)<1e-10f)continue;
                float inv=1.f/det;
                V t=r.o-tri.v;
                float u=dot(t,p)*inv;
                if(u<0 || u>1)continue;
                V q=cross(t,tri.e1);
                float v=dot(r.d,q)*inv;
                if(v<0 || u+v>1)continue;
                float d=dot(tri.e2,q)*inv;
                if(d>epsilon && d<h.t){h={d,i}; if constexpr(any)return h;}
            }
        }
        return h;
    }
};
struct RNG {
    uint32_t state;
    float next(){state^=state<<13;state^=state>>17;state^=state<<5;return (state>>8)*(1.f/16777216.f);}
};
struct Result {
    V rgb={};float sky=0;
    V slope={};float contact=0;
    Result operator+(Result b)const{return {rgb+b.rgb,sky+b.sky,slope+b.slope,contact+b.contact};}
    Result operator*(float a)const{return {rgb*a,sky*a,slope*a,contact*a};}
};
struct Frame {
    V x,y,z;
    Frame(V n):z(n) {x=unit(cross(std::abs(n.y)<.95f?V{0,1,0}:V{0,0,1},n));y=cross(n,x);}
    V sample(float u,float t) const {
        float r=std::sqrt(u),a=6.28318530718f*t;
        return x*(r*std::cos(a))+y*(r*std::sin(a))+z*std::sqrt(1.f-u);
    }
};
struct Baker {
    Scene scene;
    V sun,sunlight,skylight;
    float solarRadius,glassX,paneWidth,paneHeight;
    int paneSize;
    std::vector<uint8_t> pane;
    // A ray can leave through a clear hole, a surviving pane, or the roof.
    V transmission(V p,V dir) const {
        if(std::abs(dir.x)<1.e-6f)return {1,1,1};
        float t=(glassX-p.x)/dir.x;
        if(t<=0.f)return {1,1,1};
        V q=p+dir*t;
        float u=q.z/paneWidth+.5f,v=q.y/paneHeight;
        if(u<0.f||v<0.f||u>=1.f||v>=1.f)return {1,1,1};
        const uint8_t* pix=&pane[4*(int(v*paneSize)*paneSize+int(u*paneSize))];
        return V{float(pix[0]),float(pix[1]),float(pix[2])}*(1.f/255.f);
    }
    int spp,depth,width,height;
    std::vector<uint8_t> pixels;
    std::vector<Result> surface;
    Result sample(V origin,V n,int samples,uint32_t seed) const {
        RNG rng{seed*747796405u+2891336453u};
        Frame f(n),disk(sun);
        Result total;
        float phase=rng.next(),offset=rng.next();
        for(int i=0;i<samples;i++){
            V p=origin+n*0.003f;
            // Shifted Fibonacci spiral, then independent cosine paths.
            V d=f.sample((i+offset)/samples,phase);
            phase+=0.618033989f;if(phase>=1.f)phase-=1.f;
            const V initial=d;
            V beta={1,1,1},radiance={};
            for(int bounce=0;bounce<=depth;bounce++){
                Hit h=scene.trace(Ray(p,d));
                if(!bounce&&h.id>=0&&h.t<.28f){
                    const float a=1.f-h.t/.28f;
                    total.contact+=a*a;
                }
                if(h.id<0){
                    float sky=0.47f+0.53f*std::max(0.f,d.y);
                    const V pass=transmission(p,d);
                    radiance=radiance+beta*pass*skylight*sky;
                    if(!bounce)total.sky+=sky*dot(pass,V{.213f,.715f,.072f});
                    break;
                }
                if(bounce==depth)break;
                const Tri& hit=scene.triangles[h.id];
                V normal=dot(d,hit.n)<0?hit.n:hit.n*(-1.f);
                beta=beta*hit.rho;
                p=p+d*h.t+normal*0.003f;
                if(dot(normal,sun)>-solarRadius){
                    // Sample a finite solar disc instead of a single direction.
                    // The same angular radius drives the real-time shadow filter.
                    float r=solarRadius*std::sqrt(rng.next());
                    float angle=6.28318530718f*rng.next();
                    V dir=unit(sun+disk.x*(r*std::cos(angle))+disk.y*(r*std::sin(angle)));
                    float cosine=dot(normal,dir);
                    if(cosine>0.f && scene.trace<true>(Ray(p,dir)).id<0)
                        radiance=radiance+beta*sunlight*transmission(p,dir)*cosine;
                }
                if(std::max({beta.x,beta.y,beta.z})<0.012f)break;
                // Pull the variates in a defined order on every compiler.
                const float azimuth=rng.next(),radial=rng.next();
                d=Frame(normal).sample(radial,azimuth);
            }
            total.rgb=total.rgb+radiance;
            // Differentiate the clamped cosine with respect to the receiver
            // normal. Divide out cosine sampling and bound grazing variance.
            const float mu=std::max(.0f,dot(initial,n));
            const float weight=dot(radiance,V{.213f,.715f,.072f})/std::max(mu,.155f);
            total.slope=total.slope+(initial-n*mu)*weight;
        }
        return total*(1.f/samples);
    }
    static uint8_t enc(float x){return (uint8_t)std::clamp(std::sqrt(std::max(0.f,x))*255.f+.5f,0.f,255.f);}
    void traceRange(const Chart& c,int first,int last) {
        int w=(int)c.w,h=(int)c.h;
        const int sppHere=w*h<6 ? std::max(12,spp/2):spp;
        for(int index=first;index<last;index++){
            int x=index%w,y=index/w;
            float s=(x+.08f)/(w-.84f),t=(y+.08f)/(h-.84f);
            V p=interp(c.p,s,t),n=unit(interp(c.n,s,t));
            int pixel=(int(c.y)+y)*width+int(c.x)+x;
            surface[pixel]=sample(p,n,sppHere,pixel);
        }
    }
    void filter(const Chart& c) {
        int w=(int)c.w,h=(int)c.h;
        auto buf=&surface[int(c.y)*width+int(c.x)];
        // A bilateral filter stays within each face; no light leaks across UV islands.
        for(int y=0;y<h;y++) for(int x=0;x<w;x++) {
            Result center=buf[y*width+x],sum=center;
            float weight=1;
            int radius=(w*h>=10 && spp<512)?2:1;
            for(int j=std::max(0,y-radius);j<=std::min(h-1,y+radius);j++)
                for(int i=std::max(0,x-radius);i<=std::min(w-1,x+radius);i++){
                    if(x==i && y==j)continue;
                    Result b=buf[j*width+i];
                    float d=float((x-i)*(x-i)+(y-j)*(y-j));
                    V diff=b.rgb-center.rgb;
                    float range=0.002f+3.f*(center.rgb.y+b.rgb.y+.025f)/spp;
                    float k=std::exp(-.52f*d)/(1.f+dot(diff,diff)/(range*3.f));
                    weight+=k;sum=sum+b*k;
                }
            sum=sum*(1.f/weight);
            auto dst=&pixels[4*((int(c.y)+y)*width+int(c.x)+x)];
            dst[0]=enc(sum.rgb.x/4);dst[1]=enc(sum.rgb.y/4);dst[2]=enc(sum.rgb.z/4);
            dst[3]=enc(sum.sky);
            auto directional=dst+width*height*4;
            const float lum=dot(sum.rgb,V{.213f,.715f,.072f});
            const V g=sum.slope*(1.f/std::max(lum+.018f,.52f*std::sqrt(dot(sum.slope,sum.slope))));
            auto pack=[](float v){return uint8_t(std::clamp(128.f+64.f*v+.5f,1.f,255.f));};
            directional[0]=pack(g.x);directional[1]=pack(g.y);directional[2]=pack(g.z);
            directional[3]=enc(sum.contact);
        }
    }
};
int main(int argc,char**argv){
    if(argc<5){std::fprintf(stderr,"bake scene.bin light.rgba spp bounces [threads]\n");return 1;}
    std::ifstream in(argv[1],std::ios::binary);
    Baker b;
    int count=0;
    in.read((char*)&b.width,4);in.read((char*)&b.height,4);in.read((char*)&count,4);
    in.read((char*)&b.sun,12);b.sun=unit(b.sun);
    in.read((char*)&b.sunlight,12);
    in.read((char*)&b.solarRadius,4);
    in.read((char*)&b.glassX,4);
    in.read((char*)&b.paneWidth,4);
    in.read((char*)&b.paneHeight,4);
    in.read((char*)&b.paneSize,4);
    int exteriorCount=0;
    in.read((char*)&b.skylight,12);
    in.read((char*)&exteriorCount,4);
    if(!in||exteriorCount<0||exteriorCount>2000000)return 2;
    if(!in||b.paneSize<1||b.paneSize>4096||b.paneWidth<=0||b.paneHeight<=0||b.solarRadius<=0||b.solarRadius>=.1f)return 2;
    if(!in||count<1||count>2000000||b.width<1||b.width>16384||b.height<1||b.height>16384)return 2;
    std::vector<Chart> charts(count);
    in.read((char*)charts.data(),sizeof(Chart)*count);
    b.pane.resize(4*b.paneSize*b.paneSize);
    in.read((char*)b.pane.data(),b.pane.size());
    std::vector<Exterior> exterior(exteriorCount);
    in.read((char*)exterior.data(),sizeof(Exterior)*exteriorCount);
    if(!in)return 3;
    b.spp=std::clamp(std::atoi(argv[3]),1,65536);
    b.depth=std::clamp(std::atoi(argv[4]),1,10);
    b.pixels.resize(size_t(b.width)*b.height*8);
    b.surface.resize(b.width*b.height);
    b.scene.prepare(charts,exterior);
    int threads=argc>5?std::clamp(std::atoi(argv[5]),1,128):std::max(1,(int)std::thread::hardware_concurrency()-2);
    std::printf("%d charts, %zu triangles, %dx%d, %d paths, %d bounces, %d threads\n",count,b.scene.triangles.size(),b.width,b.height,b.spp,b.depth,threads);
    std::fflush(stdout);
    std::sort(charts.begin(),charts.end(),[](const Chart&a,const Chart&b){return a.w*a.h>b.w*b.h;});
    // A floor chart can be larger than all the smaller props put together.
    // Split by texels so one core is never left tracing a whole floor alone.
    struct Work {int chart,start,end;};
    std::vector<Work> jobs;
    int pixels=0;
    for(int i=0;i<count;i++){
        const int n=(int)(charts[i].w*charts[i].h);
        for(int j=0;j<n;j+=256)jobs.push_back({i,j,std::min(n,j+256)});
        pixels+=n;
    }
    std::atomic<int> next{0},complete{0};std::vector<std::thread> pool;
    auto start=std::chrono::steady_clock::now();
    for(int i=0;i<threads;i++)pool.emplace_back([&]{
        int j;
        while((j=next.fetch_add(1))<(int)jobs.size()){
            const Work& part=jobs[j];
            b.traceRange(charts[part.chart],part.start,part.end);
            complete+=part.end-part.start;
        }
    });
    int timer=0;while(complete.load()<pixels){
        std::this_thread::sleep_for(std::chrono::milliseconds(500));
        if(++timer%40==0){std::printf("Finished %d / %d texels\n",complete.load(),pixels);std::fflush(stdout);}
    }
    for(auto&t:pool)t.join();
    for(const auto& c:charts)b.filter(c);
    double secs=std::chrono::duration<double>(std::chrono::steady_clock::now()-start).count();
    std::printf("Baked in %.1f s\n",secs);
    std::ofstream out(argv[2],std::ios::binary);
    out.write((char*)b.pixels.data(),b.pixels.size());
    return out?0:4;
}
