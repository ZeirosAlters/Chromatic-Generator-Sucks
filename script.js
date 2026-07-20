const input = document.getElementById("sample");
const button = document.getElementById("generate");

const status = document.getElementById("status");
const bar = document.getElementById("bar");
const sampleList = document.getElementById("sampleList");

let samples = [];



// ===============================
// DETECTAR SAMPLES
// ===============================

input.onchange = () => {

    samples = [...input.files]
    .filter(file =>
        file.name.toLowerCase().endsWith(".wav")
    );


    samples.sort((a,b)=>{

        let na=parseInt(a.name);
        let nb=parseInt(b.name);

        if(isNaN(na)||isNaN(nb))
            return a.name.localeCompare(b.name);

        return na-nb;

    });


    sampleList.innerHTML="";


    samples.forEach(file=>{

        let div=document.createElement("div");

        div.textContent=file.name;

        sampleList.appendChild(div);

    });


    status.textContent =
        samples.length+" sample(s) found.";

};





// ===============================
// GENERAR CROMATICA
// ===============================

button.onclick = async()=>{


    if(samples.length===0){

        alert("Select your samples folder.");
        return;

    }



    let amount =
    parseInt(
        document.getElementById("range").value
    );



    let gap =
    parseFloat(
        document.getElementById("gap").value
    );



    let dump =
    document.getElementById("dump").checked;



    status.textContent="Generating...";

    bar.style.width="0%";



    let ctx=new AudioContext();


    let generated=[];



    for(let i=0;i<amount;i++){


        let sample =
        samples[i % samples.length];



        // Cada repetición sube el tono
        let cycle =
        Math.floor(i / samples.length);



        // +1 semitonos por vuelta
        let semitones =
        cycle * 1;



        let audio =
        await pitchSample(
            ctx,
            sample,
            semitones,
            gap
        );



        generated.push(audio);



        bar.style.width =
        ((i+1)/amount*60)+"%";


    }



    status.textContent=
    "Combining audio...";



    let final =
    mergeBuffers(
        ctx,
        generated
    );



    downloadBuffer(
        final,
        "Chromatic_Scale.wav"
    );



    if(dump)
        createDump(generated);



    bar.style.width="100%";


    status.textContent="Finished!";


};






// ===============================
// PITCH CORREGIDO
// ===============================


async function pitchSample(
ctx,
file,
semitones,
gap
){


let data =
await file.arrayBuffer();



let buffer =
await ctx.decodeAudioData(data);



let ratio =
Math.pow(
2,
semitones/12
);



let newLength =
Math.floor(
buffer.length / ratio
);



let gapSamples =
Math.floor(
ctx.sampleRate * gap
);



let output =
ctx.createBuffer(
buffer.numberOfChannels,
newLength + gapSamples,
buffer.sampleRate
);





for(
let ch=0;
ch<buffer.numberOfChannels;
ch++
){


let input =
buffer.getChannelData(ch);



let out =
output.getChannelData(ch);



for(
let i=0;
i<newLength;
i++
){


let pos =
i * ratio;



let index =
Math.floor(pos);



let next =
Math.min(
index+1,
input.length-1
);



let frac =
pos-index;



// interpolación suave

out[i] =
input[index] *
(1-frac)
+
input[next] *
frac;



}



}




return output;


}







// ===============================
// UNIR BUFFERS
// ===============================

function mergeBuffers(ctx,buffers){


let channels =
buffers[0].numberOfChannels;


let length =
buffers.reduce(
(a,b)=>a+b.length,
0
);



let result =
ctx.createBuffer(
channels,
length,
buffers[0].sampleRate
);



let offset=0;



for(let buffer of buffers){


for(
let ch=0;
ch<channels;
ch++
){

result
.getChannelData(ch)
.set(
buffer.getChannelData(ch),
offset
);

}


offset+=buffer.length;


}


return result;

}







// ===============================
// DESCARGAR WAV
// ===============================

function downloadBuffer(buffer,name){


let wav =
bufferToWav(buffer);



let blob =
new Blob(
[wav],
{
type:"audio/wav"
}
);



let a=document.createElement("a");


a.href=
URL.createObjectURL(blob);



a.download=name;


a.click();


}







// ===============================
// DUMP ZIP
// ===============================

async function createDump(buffers){


let zip=new JSZip();



buffers.forEach((buffer,i)=>{


zip.file(
(i+1)+".wav",
bufferToWav(buffer)
);


});



let blob =
await zip.generateAsync(
{
type:"blob"
}
);



let a=document.createElement("a");


a.href=
URL.createObjectURL(blob);



a.download=
"Chromatic_Dump.zip";


a.click();


}







// ===============================
// WAV ENCODER
// ===============================

function bufferToWav(buffer){

let channels=buffer.numberOfChannels;

let length=
buffer.length*channels*2+44;


let array=
new ArrayBuffer(length);


let view=
new DataView(array);


let offset=0;



function write(text){

for(let i=0;i<text.length;i++){

view.setUint8(
offset++,
text.charCodeAt(i)
);

}

}



write("RIFF");


view.setUint32(
offset,
length-8,
true
);

offset+=4;


write("WAVE");

write("fmt ");


view.setUint32(
offset,
16,
true
);

offset+=4;


view.setUint16(offset,1,true);
offset+=2;


view.setUint16(offset,channels,true);
offset+=2;


view.setUint32(
offset,
buffer.sampleRate,
true
);

offset+=4;


view.setUint32(
offset,
buffer.sampleRate*channels*2,
true
);

offset+=4;


view.setUint16(
offset,
channels*2,
true
);

offset+=2;


view.setUint16(
offset,
16,
true
);

offset+=2;


write("data");


view.setUint32(
offset,
length-offset-4,
true
);

offset+=4;



for(let i=0;i<buffer.length;i++){


for(let ch=0;ch<channels;ch++){


let sample =
buffer.getChannelData(ch)[i];



sample =
Math.max(
-1,
Math.min(
1,
sample
)
);



view.setInt16(
offset,
sample<0?
sample*0x8000:
sample*0x7FFF,
true
);



offset+=2;


}

}


return view;

}