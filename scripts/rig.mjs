export const jointName=name=>name.replace(/^\w+Biped\./,'')

export function playerHull(data){
  let offset=data.readUInt32LE(0)
  const count=data.readUInt32LE(8)
  for(let i=0;i<count;i++)offset+=4+data.readUInt32LE(offset)
  const info=data.toString('latin1',offset).replace(/"(name|parent|rootname)" "([^"]+)"/g,
    (_,key,value)=>'"'+key+'" "'+jointName(value)+'"')
  return Buffer.concat([data.subarray(0,offset),Buffer.from(info,'latin1')])
}
